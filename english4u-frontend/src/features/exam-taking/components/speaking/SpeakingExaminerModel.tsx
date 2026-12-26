import { type FC, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { SpeakingVisemeCode } from '../../utils/speakingPlayback.utils';

interface SpeakingExaminerModelProps {
    activeViseme: SpeakingVisemeCode;
    isPromptPlaying: boolean;
    isRecording: boolean;
    audioLevel: number;
    onAvailabilityChange?: (isAvailable: boolean) => void;
}

type MorphTargetBinding = {
    dictionary: Record<string, number>;
    influences: number[];
    mouth: { code: SpeakingVisemeCode; index: number; velocity: number }[];
};

const DEFAULT_CAMERA_DISTANCE = 1.08;
const MODEL_URL = '/avatars/james.glb';

// James uses the same viseme names on the head and lower teeth.
const VISEME_TARGETS: Record<Exclude<SpeakingVisemeCode, 'X'>, string> = {
    A: 'viseme_aa', B: 'viseme_PP', C: 'viseme_I', D: 'viseme_TH',
    E: 'viseme_E', F: 'viseme_FF', G: 'viseme_O', H: 'viseme_kk',
};

const isMorphableMesh = (object: THREE.Object3D): object is THREE.Mesh & {
    morphTargetDictionary: Record<string, number>;
    morphTargetInfluences: number[];
} => {
    const mesh = object as THREE.Mesh;
    return !!mesh.isMesh && !!mesh.morphTargetDictionary && !!mesh.morphTargetInfluences;
};

const findObjectByNamePattern = (root: THREE.Object3D, patterns: RegExp[]) => {
    let matchedObject: THREE.Object3D | null = null;
    root.traverse((object) => {
        if (matchedObject) {
            return;
        }

        if (patterns.some((pattern) => pattern.test(object.name))) {
            matchedObject = object;
        }
    });

    return matchedObject;
};

const findObjectByPreferredNames = (root: THREE.Object3D, names: string[], fallbackPatterns: RegExp[]) => (
    names
        .map((name) => root.getObjectByName(name))
        .find(Boolean)
    ?? findObjectByNamePattern(root, fallbackPatterns)
);

export const SpeakingExaminerModel: FC<SpeakingExaminerModelProps> = ({
    activeViseme,
    isPromptPlaying,
    isRecording,
    audioLevel,
    onAvailabilityChange,
}) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const stateRef = useRef({
        activeViseme,
        isPromptPlaying,
        isRecording,
        audioLevel,
    });

    useEffect(() => {
        stateRef.current = {
            activeViseme,
            isPromptPlaying,
            isRecording,
            audioLevel,
        };
    }, [activeViseme, audioLevel, isPromptPlaying, isRecording]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) {
            return undefined;
        }

        let disposed = false;
        let visible = false;
        let firstFrame = true;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let frameId: number | null = null;
        let modelRoot: THREE.Object3D | null = null;
        let faceTargetRef: THREE.Vector3 | null = null;
        let headHeightRef = 0.28;
        const morphBindings: MorphTargetBinding[] = [];

        let head: THREE.Object3D | undefined;
        const rest = new THREE.Quaternion();
        const motion = new THREE.Quaternion();
        const angles = new THREE.Euler();
        let nod = 0;

        const scene = new THREE.Scene();
        scene.background = null;

        const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
        camera.position.set(0, 1.35, 3.2);

        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        } catch {
            onAvailabilityChange?.(false);
            return;
        }
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setPixelRatio(Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)));
        renderer.setSize(container.clientWidth || 1, container.clientHeight || 1, false);
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.display = 'block';
        container.appendChild(renderer.domElement);

        const ambientLight = new THREE.HemisphereLight(0xffffff, 0xbfd7ff, 1.55);
        scene.add(ambientLight);

        const keyLight = new THREE.DirectionalLight(0xfff3e9, 2.4);
        keyLight.position.set(2.5, 3.5, 4);
        const rim = new THREE.DirectionalLight(0xffe3bc, 2.2);
        rim.position.set(-2, 3, -3);
        scene.add(keyLight, rim);

        const fillLight = new THREE.DirectionalLight(0x8fb7ff, 1.2);
        fillLight.position.set(-3, 1.4, 2);
        scene.add(fillLight);

        const updateCameraForContainer = () => {
            const width = container.clientWidth || 1;
            const height = container.clientHeight || 1;
            const aspect = width / height;
            const faceTarget = faceTargetRef ?? new THREE.Vector3(0, 0.08, 0);
            const verticalDistance = headHeightRef * 3.2;
            const horizontalDistance = !head && aspect < 1.55
                ? verticalDistance * (1.55 / Math.max(0.75, aspect))
                : verticalDistance;
            const cameraDistance = Math.max(DEFAULT_CAMERA_DISTANCE, horizontalDistance);

            camera.aspect = width / height;
            camera.position.set(faceTarget.x, faceTarget.y, faceTarget.z + cameraDistance);
            camera.lookAt(faceTarget);
            camera.updateProjectionMatrix();
            renderer.setSize(width, height, false);
        };

        const frameModel = (root: THREE.Object3D) => {
            const box = new THREE.Box3().setFromObject(root);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const height = size.y || 1;

            root.position.sub(center);
            root.scale.setScalar(3.35 / height);
            root.updateMatrixWorld(true);

            const headObject = findObjectByPreferredNames(root, ['Head', 'AvatarHead'], [/^Head$/i, /AvatarHead/i]);
            const headTopObject = findObjectByPreferredNames(root, ['HeadTop_End'], [/HeadTop/i]);
            const neckObject = findObjectByPreferredNames(root, ['Neck', 'Neck1', 'Neck2'], [/^Neck2?$/i, /^Neck$/i]);

            const headPosition = headObject
                ? headObject.getWorldPosition(new THREE.Vector3())
                : new THREE.Vector3(0, height * 0.2, 0);
            const headTopPosition = headTopObject
                ? headTopObject.getWorldPosition(new THREE.Vector3())
                : headPosition.clone().add(new THREE.Vector3(0, height * 0.12, 0));
            const neckPosition = neckObject
                ? neckObject.getWorldPosition(new THREE.Vector3())
                : headPosition.clone().add(new THREE.Vector3(0, -height * 0.1, 0));
            const faceTarget = headPosition.clone().lerp(headTopPosition, 0.42);
            const headHeight = Math.max(0.28, Math.abs(headTopPosition.y - neckPosition.y));
            faceTargetRef = faceTarget;
            headHeightRef = headHeight;
            updateCameraForContainer();
        };

        let lastFrame = performance.now();
        let smile = 0.21;
        const tick = () => {
            if (disposed) return;
            const now = performance.now();
            const dt = Math.min((now - lastFrame) / 1000, 0.05);
            lastFrame = now;
            const { activeViseme, isPromptPlaying, isRecording, audioLevel } = stateRef.current;
            const weight = isPromptPlaying ? THREE.MathUtils.clamp(0.24 + audioLevel * 0.74, 0, 0.92) : 0;

            // Critically damped response: keep the previous lip velocity when a new
            // sound starts. Adjacent shapes overlap without resetting the jaw.
            const speed = 29;
            const decay = Math.exp(-speed * dt);
            for (const { mouth, influences } of morphBindings) {
                for (const shape of mouth) {
                    const target = shape.code === activeViseme ? weight : 0;
                    const offset = influences[shape.index] - target;
                    const slope = shape.velocity + speed * offset;
                    influences[shape.index] = target + (offset + slope * dt) * decay;
                    shape.velocity = (shape.velocity - speed * slope * dt) * decay;
                }
            }

            if (head) {
                const t = now / 1000;
                smile = THREE.MathUtils.damp(smile, isPromptPlaying ? 0.05 : 0.21, 10, dt);
                nod = THREE.MathUtils.damp(nod, isRecording ? 0.07 : isPromptPlaying ? 0.028 : 0.01, 4.5, dt);
                if (reducedMotion.matches) angles.set(0, 0, 0);
                else angles.set(nod * Math.sin(t * 3.6), 0.062 * Math.sin(t * 0.94), 0.022 * Math.sin(t));
                head.quaternion.copy(rest).multiply(motion.setFromEuler(angles));
                const blink = Math.exp(-Math.pow(((t % 3.85) - 2) / 0.072, 2));
                for (const {dictionary, influences} of morphBindings) {
                    for (const name of ['eyeBlinkLeft', 'eyeBlinkRight']) {
                        if (dictionary[name] != null) influences[dictionary[name]] = blink;
                    }
                    for (const name of ['mouthSmileLeft', 'mouthSmileRight']) {
                        if (dictionary[name] != null) influences[dictionary[name]] = smile;
                    }
                }
            }

            renderer.render(scene, camera);
            if (firstFrame) {
                firstFrame = false;
                onAvailabilityChange?.(true);
            }
            frameId = window.requestAnimationFrame(tick);
        };

        const loader = new GLTFLoader();
        loader.load(
            MODEL_URL,
            (gltf) => {
                if (disposed) {
                    return;
                }

                modelRoot = gltf.scene;
                const morphTargetNames: string[] = [];

                modelRoot.traverse((object) => {
                    if (isMorphableMesh(object)) {
                        morphTargetNames.push(...Object.keys(object.morphTargetDictionary));
                        const mouth: MorphTargetBinding['mouth'] = [];
                        for (const code of Object.keys(VISEME_TARGETS) as (keyof typeof VISEME_TARGETS)[]) {
                            const index = object.morphTargetDictionary[VISEME_TARGETS[code]];
                            if (index != null) mouth.push({ code, index, velocity: 0 });
                        }
                        morphBindings.push({
                            mouth,
                            dictionary: object.morphTargetDictionary,
                            influences: object.morphTargetInfluences,
                        });
                    }
                });

                if ((import.meta as any).env.DEV && morphTargetNames.length > 0) {
                    console.info('[SpeakingExaminerModel] GLB morph targets:', Array.from(new Set(morphTargetNames)).sort());
                }

                head = modelRoot.getObjectByName('Head');
                if (head) rest.copy(head.quaternion);
                frameModel(modelRoot);
                scene.add(modelRoot);
                updateCameraForContainer();
                if (visible) tick();
            },
            undefined,
            () => {
                if (!disposed) onAvailabilityChange?.(false);
            },
        );

        // Keep the loaded model but stop drawing while the viewer is off screen.
        const visibility = new IntersectionObserver(([entry]) => {
            if (visible === entry.isIntersecting || disposed) return;
            visible = entry.isIntersecting;
            if (visible && modelRoot) tick();
            else if (frameId != null) window.cancelAnimationFrame(frameId);
        });
        visibility.observe(container);
        const resizeObserver = new ResizeObserver(updateCameraForContainer);
        resizeObserver.observe(container);

        return () => {
            disposed = true;
            if (frameId != null) {
                window.cancelAnimationFrame(frameId);
            }
            resizeObserver.disconnect();
            visibility.disconnect();

            scene.traverse((object) => {
                const mesh = object as THREE.Mesh;
                if (!mesh.isMesh) {
                    return;
                }

                mesh.geometry?.dispose();
                const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                materials.forEach((material) => {
                    for (const value of Object.values(material)) {
                        if (value instanceof THREE.Texture) value.dispose();
                    }
                    material.dispose();
                });
                if (mesh instanceof THREE.SkinnedMesh) mesh.skeleton.dispose();
            });

            renderer.dispose();
            renderer.domElement.remove();
        };
    }, [onAvailabilityChange]);

    return (
        <div
            ref={containerRef}
            style={{
                position: 'absolute',
                inset: 0,
            }}
        />
    );
};
