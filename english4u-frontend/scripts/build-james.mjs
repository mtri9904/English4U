// Run with node scripts/build-james.mjs. This design uses examiner.glb's bind pose,
// facial rig and textures. All measurements below are in metres.
import { readFileSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const avatars = new URL('../public/avatars/', import.meta.url)
const file = readFileSync(new URL('./examiner.glb', import.meta.url))
const end = 20 + file.readUInt32LE(12)
const gltf = JSON.parse(file.toString('utf8', 20, end))
const binary = file.subarray(end + 8)
const chunks = [binary]
const primitive = name => gltf.meshes.find(m => m.name === name).primitives[0]
const material = name => gltf.materials[primitive(name).material]
const face = primitive('AvatarHead')
const position = gltf.accessors[face.attributes.POSITION]
const view = gltf.bufferViews[position.bufferView]
if (position.count !== 7267 || view.byteStride || position.componentType !== 5126)
    throw Error('Expected the original examiner head mesh')

function append(array, type, target = 34962) {
    const buffer = gltf.buffers[0]
    const data = Buffer.from(array.buffer, array.byteOffset, array.byteLength)
    const pad = Buffer.alloc((4 - data.length % 4) % 4)
    chunks.push(data, pad)
    const bufferView = gltf.bufferViews.push({
        buffer: 0, byteLength: data.length, byteOffset: buffer.byteLength, target,
    }) - 1
    buffer.byteLength += data.length + pad.length
    return gltf.accessors.push({
        bufferView, componentType: array instanceof Float32Array ? 5126 : 5125,
        count: array.length / (type === 'VEC3' ? 3 : 1), type,
    }) - 1
}

// Localised changes leave eyelids, lips and neck seams aligned with the rig.
const vertices = new Float32Array(binary.buffer,
    binary.byteOffset + view.byteOffset + (position.byteOffset ?? 0), position.count * 3)
const colors = new Float32Array(vertices.length)
const bell = x => Math.exp(-x*x)
const smooth = T.MathUtils.smoothstep
const bounds = new T.Box3()
for (let i = 0; i < vertices.length; i += 3) {
    const p = new T.Vector3().fromArray(vertices, i)
    const { x, y, z } = p
    const side = Math.abs(x)
    const jaw = bell((y-1.588)/.035) * smooth(z, -.02, .066)
    const cheek = bell((y-1.644)/.017) * bell((side-.052)/.022) * smooth(z,.04,.09)
    const nose = bell((y-1.64)/.023) * smooth(z,.114,.14)
    p.x *= 1 + .114 * jaw * smooth(side,.025,.054) + .047*cheek - .11*nose
    p.z += .004*cheek + .003*nose + .005*bell((y-1.566)/.018)*smooth(z,.07,.115)
    p.y += .009*smooth(y,1.75,1.815) - .003*jaw
    p.toArray(vertices,i)
    bounds.expandByPoint(p)
    const hair = Math.max(smooth(y,1.721,1.769), smooth(y,1.68,1.71)*smooth(side,.054,.074))
    const beard = (1-smooth(y,1.582,1.605))*smooth(y,1.543,1.564)*smooth(z,.025,.07)
    new T.Color(1,1,1).lerp(new T.Color(.22,.32,.45),hair)
        .lerp(new T.Color(.56,.65,.76),beard).toArray(colors,i)
}
position.min = bounds.min.toArray()
position.max = bounds.max.toArray()
face.attributes.COLOR_0 = append(colors,'VEC3')
material('outfit_top').pbrMetallicRoughness.baseColorFactor = [.38,.078,.22,1]
for (const eye of ['AvatarLeftEyeball','AvatarRightEyeball']) {
    const m = material(eye)
    m.pbrMetallicRoughness.roughnessFactor = .27
    m.extensions.KHR_materials_specular.specularFactor = .45
}

// Form the rims, bridge and temples in the same coordinate system as the face.
const frame = [], metal = []
function tube(parts, points, radius, closed = false) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)),closed)
    parts.push(new T.TubeGeometry(curve,closed ? 80 : 24,radius,10,closed))
}
for (const s of [-1,1]) {
    const rim = Array.from({length:48}, (_,i) => {
        const a = i*Math.PI/24
        const u = Math.cos(a), v = Math.sin(a)
        return [s*(.035+.027*u*(1+.08*v)),1.671+.021*v*(1+.15*u*u)+.001*u,.12-.006*u]
    })
    tube(frame,rim,.00165,true)
    tube(frame,[[s*.061,1.681,.114],[s*.068,1.681,.109],[s*.078,1.679,.061],
        [s*.082,1.675,.012],[s*.08,1.65,-.013]],.00165)
    tube(metal,[[s*.059,1.681,.115],[s*.063,1.681,.1155],[s*.066,1.681,.113]],.0011)
}
tube(metal,[[-.009,1.677,.126],[0,1.68,.131],[.009,1.677,.126]],.0013)

function component(parts, name, color, metallicFactor) {
    const mesh = mergeGeometries(parts)
    mesh.computeBoundingBox()
    const POSITION = append(mesh.attributes.position.array,'VEC3')
    gltf.accessors[POSITION].min = mesh.boundingBox.min.toArray()
    gltf.accessors[POSITION].max = mesh.boundingBox.max.toArray()
    const material = gltf.materials.push({name, pbrMetallicRoughness:{
        baseColorFactor:[...color,1], metallicFactor, roughnessFactor:.32,
    }}) - 1
    return {attributes:{POSITION, NORMAL:append(mesh.attributes.normal.array,'VEC3')},
        indices:append(Uint32Array.from(mesh.index.array),'SCALAR',34963), material}
}
const mesh = gltf.meshes.push({name:'JamesFrames',primitives:[
    component(frame,'Midnight acetate',[.016,.018,.031],.12),
    component(metal,'Brushed gold',[.86,.49,.18],.54),
]}) - 1
const head = gltf.nodes.findIndex(n => n.name === 'Head')
const bind = new T.Matrix4()
for (let i=head; i>=0; i=gltf.nodes.findIndex(n => n.children?.includes(i))) {
    const n = gltf.nodes[i]
    bind.premultiply(new T.Matrix4().compose(new T.Vector3(...(n.translation ?? [])),
        new T.Quaternion(...(n.rotation ?? [])),new T.Vector3(...(n.scale ?? [1,1,1]))))
}
gltf.nodes[head].children.push(gltf.nodes.push({
    name:'JamesGlasses',mesh,matrix:bind.invert().toArray(),
})-1)

// Rotate around the model's forward axis, accounting for each bone's parent frame.
// Keep the elbows slightly away from the torso and the wrists next to the hips.
function lowerArmBone(name, degrees) {
    const bone = gltf.nodes.findIndex(n => n.name === name)
    const parent = new T.Quaternion()
    for (let i = gltf.nodes.findIndex(n => n.children?.includes(bone)); i >= 0;
        i = gltf.nodes.findIndex(n => n.children?.includes(i))) {
        parent.premultiply(new T.Quaternion(...(gltf.nodes[i].rotation ?? [])))
    }
    const axis = new T.Vector3(0, 0, 1).applyQuaternion(parent.normalize().invert())
    const delta = new T.Quaternion().setFromAxisAngle(axis, T.MathUtils.degToRad(degrees))
    gltf.nodes[bone].rotation = delta.multiply(new T.Quaternion(...gltf.nodes[bone].rotation)).normalize().toArray()
}
for (const [side, sign] of [['Left', -1], ['Right', 1]]) {
    lowerArmBone(side + 'Arm', sign * 79)
    lowerArmBone(side + 'ForeArm', sign * 14)
}

const json = Buffer.from(JSON.stringify(gltf))
const padded = Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
const bin = Buffer.concat(chunks)
const words = (...values) => Buffer.from(new Uint32Array(values).buffer)
writeFileSync(new URL('james.glb',avatars),Buffer.concat([
    words(0x46546c67,2,28+padded.length+bin.length,padded.length,0x4e4f534a),
    padded,words(bin.length,0x004e4942),bin,
]))
