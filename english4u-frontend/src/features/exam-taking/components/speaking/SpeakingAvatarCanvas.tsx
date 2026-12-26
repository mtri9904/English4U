import { useState, type FC } from 'react';
import { AudioOutlined, SoundOutlined } from '@ant-design/icons';
import type { SpeakingVisemeCode } from '../../utils/speakingPlayback.utils';
import { SpeakingExaminerModel } from './SpeakingExaminerModel';


interface SpeakingAvatarCanvasProps {
    idleLabel?: string;
    microphoneLevel: number;
    promptAudioLevel: number;
    isPromptPlaying: boolean;
    isRecording: boolean;
    activeViseme?: SpeakingVisemeCode;
}

const WAVE_BAR_COUNT = 14;

export const SpeakingAvatarCanvas: FC<SpeakingAvatarCanvasProps> = ({
    microphoneLevel,
    promptAudioLevel,
    isPromptPlaying,
    isRecording,
    idleLabel = 'James · Giám khảo AI',
    activeViseme = 'X',
}) => {
    const [isModelAvailable, setIsModelAvailable] = useState<boolean | null>(null);
    const speakerLevel = isPromptPlaying ? promptAudioLevel : isRecording ? microphoneLevel : 0.06;
    const bars = Array.from({ length: WAVE_BAR_COUNT }, (_, index) => {
        const distanceToCenter = Math.abs(index - (WAVE_BAR_COUNT - 1) / 2);
        const intensity = Math.max(0.16, speakerLevel * (1 - distanceToCenter / WAVE_BAR_COUNT));
        return {
            key: index,
            height: `${Math.max(12, Math.round(18 + intensity * 58))}px`,
            opacity: Math.min(1, 0.32 + intensity),
        };
    });

    return (
        <div className="james-room">
            <SpeakingExaminerModel
                activeViseme={activeViseme}
                audioLevel={speakerLevel}
                isPromptPlaying={isPromptPlaying}
                isRecording={isRecording}
                onAvailabilityChange={setIsModelAvailable}
            />
            <div
                role="status"
                aria-hidden={!!isModelAvailable}
                className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/25 backdrop-blur-sm motion-safe:transition-[opacity,visibility] motion-safe:duration-300 ${isModelAvailable ? 'invisible opacity-0' : ''}`}
            >
                <div className="relative rounded-full bg-white/80 p-1">
                    <img src="/images/james-portrait.png" alt="" className="block size-24 rounded-full" />
                    {isModelAvailable === null && (
                        <span className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-blue-600 motion-safe:animate-spin" />
                    )}
                </div>
                <span className="rounded-full bg-slate-900/85 px-4 py-2 text-sm font-medium text-white">
                    {isModelAvailable === false ? 'Không tải được mô hình James' : 'James đang vào…'}
                </span>
            </div>
            {(isModelAvailable || isRecording || isPromptPlaying) && <div className="james-status" role="status">
                {isRecording ? <AudioOutlined /> : <SoundOutlined />}
                {isRecording ? 'Đang ghi âm' : isPromptPlaying ? 'James đang nói' : idleLabel}
                {(isPromptPlaying || isRecording) && <span className="james-wave" aria-hidden="true">
                    {bars.map(bar => <i key={bar.key} style={{ height: bar.height, opacity: bar.opacity }} />)}
                </span>}
            </div>}
        </div>
    );
};
