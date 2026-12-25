import { callApi } from '@/apis/handleApi';

type Event = {
    setupComplete?: object;
    sessionResumptionUpdate?: { resumable: boolean; newHandle?: string };
    goAway?: { timeLeft?: string };
    serverContent?: {
        inputTranscription?: { text?: string };
        outputTranscription?: { text?: string };
        modelTurn?: { parts: { inlineData?: { data: string } }[] };
        turnComplete?: boolean;
        interrupted?: boolean;
    };
};
export type Speaker = 'Bạn' | 'James';
type Handlers = {
    ready: () => void;
    paused: (message: string, automatic: boolean) => void;
    notice: (message: string) => void;
    restoredFromText: () => void;
    end: (message: string) => void;
    text: (speaker: Speaker, value: string, append: boolean) => void;
    level: (value: number) => void;
    busy: (value: boolean) => void;
};

export class JamesLive {
    private socket?: WebSocket;
    private output = new AudioContext();
    private analyser = this.output.createAnalyser();
    private input?: AudioContext;
    private mic?: MediaStream;
    private sources = new Set<AudioBufferSourceNode>();
    private until = 0;
    private frame = 0;
    private closed = false;
    private timeout?: number;
    private last?: Speaker;
    private waiting = false;

    constructor(private ui: Handlers) {
        this.analyser.connect(this.output.destination);
    }

    private credentials?: { token: string; model: string; next?: number };
    private handle?: string;
    private version = 0;
    private idleWarning?: number;
    private idleTimer?: number;
    private reconnectTimer?: number;
    private deadline?: number;
    private scenario = '';
    private connectedBefore = false;
    private retryAfter = 0;
    private readonly online = () => {
        window.removeEventListener('online', this.online);
        if (!this.closed) {
            this.ui.paused('', true);
            void this.resume();
        }
    };
    private history: { speaker: Speaker; text: string }[] = [];

    private activity() {
        clearTimeout(this.idleWarning);
        clearTimeout(this.idleTimer);
        if (!this.deadline) this.ui.notice('');
        if (this.mic) return;
        this.idleWarning = window.setTimeout(() => {
            if (!this.deadline) this.ui.notice('Sau 30 giây nữa, cuộc trò chuyện sẽ tạm dừng nếu bạn chưa trả lời.');
        }, 90000);
        this.idleTimer = window.setTimeout(() => this.pause('Đã tạm dừng sau 2 phút không tương tác.'), 120000);
    }

    private disconnect() {
        window.removeEventListener('online', this.online);
        this.version++;
        clearTimeout(this.timeout);
        clearTimeout(this.idleWarning);
        clearTimeout(this.idleTimer);
        clearTimeout(this.reconnectTimer);
        clearTimeout(this.deadline);
        this.deadline = undefined;
        const ws = this.socket;
        this.socket = undefined;
        ws?.close();
        this.stopMic();
        this.silence();
        this.waiting = false;
        this.last = undefined;
        this.ui.busy(false);
        this.ui.notice('');
    }

    private pause(reason: string, retry = false) {
        this.disconnect();
        if (!this.connectedBefore) return this.close(reason);
        if (retry && !navigator.onLine) window.addEventListener('online', this.online, { once: true });
        const automatic = retry && navigator.onLine && Date.now() >= this.retryAfter;
        this.ui.paused(reason, automatic);
        if (automatic) {
            this.retryAfter = Date.now() + 15000;
            this.reconnectTimer = window.setTimeout(() => void this.resume(), 1200);
        }
    }

    resume() {
        window.removeEventListener('online', this.online);
        return this.connect(this.scenario, 0, !!this.handle && !!this.credentials);
    }

    async connect(scenario: string, start = 0, resume = false) {
        if (this.closed) return;
        this.scenario = scenario;
        const attempt = ++this.version;
        this.timeout = window.setTimeout(() => this.pause('Kết nối quá lâu. Hãy thử lại.'), 25000);
        try {
            await this.output.resume();
            const auth = resume && this.credentials ? this.credentials :
                await callApi<{ token: string; model: string; next?: number }>(
                    '/practice/conversation/token?start=' + start, {}, 'post');
            if (attempt !== this.version) return;
            this.credentials = auth;
            const { token, model, next } = auth;
            let established = false;
            const ws = this.socket = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=' + encodeURIComponent(token));
            ws.binaryType = 'arraybuffer';
            ws.onopen = () => {
                if (attempt !== this.version) return;
                ws.send(JSON.stringify({ setup: {
                    model, sessionResumption: resume ? { handle: this.handle } : {},
                    contextWindowCompression: { slidingWindow: {} },
                } }));
            };
            ws.onclose = e => {
                if (attempt !== this.version) return;
                const reason = e.reason.toLowerCase();
                if (!navigator.onLine) return this.pause('Mất mạng. James sẽ kết nối lại khi có mạng.', established);
                if (/inactiv|idle/.test(reason)) return this.pause('Phiên tạm dừng do không tương tác.');
                if (!established && resume && e.code !== 1006) {
                    this.handle = undefined;
                    clearTimeout(this.timeout);
                    void this.connect(scenario);
                    return;
                }
                if (!established && !resume && next != null && next > start) {
                    clearTimeout(this.timeout);
                    void this.connect(scenario, next);
                    return;
                }
                if (/quota|resource.exhausted|rate.limit/.test(reason))
                    return this.pause('Gemini đã đạt giới hạn sử dụng. Hãy thử lại sau.');
                if (e.code === 1008) return this.pause('Gemini từ chối kết nối. Hãy thử lại sau.');
                if (e.code === 1006) return this.pause('Mất kết nối với James.', established);
                this.pause(e.code === 1000 || this.deadline ? 'Phiên kết nối đã hết hạn.' :
                    'Gemini ngắt kết nối (mã ' + e.code + ').', established);
            };
            ws.onmessage = e => {
                if (attempt !== this.version) return;
                try {
                    const event: Event = JSON.parse(typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data));
                    if (event.setupComplete) {
                        established = true;
                        clearTimeout(this.timeout);
                        this.ui.ready();
                        this.activity();
                        if (!resume) {
                            this.handle = undefined;
                            const prior = this.history;
                            if (prior.length) this.ui.restoredFromText();
                            this.send(prior.length ? scenario + '\nContinue from this transcript. Do not greet again. Ask one follow-up question.\n' +
                                JSON.stringify(prior.slice(-16)) : scenario, false);
                        }
                        this.connectedBefore = true;
                    }
                    const update = event.sessionResumptionUpdate;
                    if (update) this.handle = update.resumable ? update.newHandle || this.handle : undefined;
                    if (event.goAway) {
                        const seconds = parseFloat(event.goAway.timeLeft ?? '0') || 0;
                        this.ui.notice('Phiên sắp hết hạn. James sẽ kết nối lại và tắt micro.');
                        clearTimeout(this.deadline);
                        this.deadline = window.setTimeout(() => this.pause('Đang gia hạn phiên.', true), Math.max(0, seconds * 1000 - 1500));
                    }
                    const turn = event.serverContent;
                    if (!turn) return;
                    this.activity();
                    if (turn.interrupted) this.silence();
                    if (turn.inputTranscription?.text) this.transcribe('Bạn', turn.inputTranscription.text);
                    if (turn.outputTranscription?.text) this.transcribe('James', turn.outputTranscription.text);
                    for (const part of turn.modelTurn?.parts ?? []) {
                        if (part.inlineData) this.play(part.inlineData.data);
                    }
                    if (turn.turnComplete) {
                        this.last = undefined;
                        this.waiting = false;
                        clearTimeout(this.timeout);
                        if (!this.sources.size) this.ui.busy(false);
                    }
                } catch { this.pause('Không đọc được phản hồi. Hãy thử kết nối lại.'); }
            };
        } catch (error) {
            if (attempt !== this.version) return;
            const status = (error as { response?: { status?: number } })?.response?.status;
            this.pause(status === 429 ? 'Đã đạt giới hạn kết nối. Hãy thử lại sau một phút.' :
                'Chưa kết nối được với James. Hãy kiểm tra mạng và thử lại.');
        }
    }

    private transcribe(speaker: Speaker, value: string) {
        const prev = this.history[this.history.length - 1];
        if (this.last === speaker && prev) prev.text += value;
        else this.history.push({ speaker, text: value });
        this.ui.text(speaker, value, speaker === this.last);
        this.last = speaker;
    }

    send(text: string, show = true) {
        if (this.socket?.readyState !== WebSocket.OPEN || this.closed) return;
        this.socket.send(JSON.stringify({ realtimeInput: { text } }));
        this.activity();
        if (show) {
            this.last = undefined;
            this.transcribe('Bạn', text);
            this.last = undefined;
        }
        this.ui.busy(true);
        this.waiting = true;
        clearTimeout(this.timeout);
        this.timeout = window.setTimeout(() => this.pause('James chưa phản hồi. Hãy kết nối lại.'), 45000);
    }

    async startMic() {
        const attempt = this.version;
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (attempt !== this.version) { stream.getTracks().forEach(t => t.stop()); return false; }
        this.mic = stream;
        this.activity();
        const ctx = this.input = new AudioContext({ sampleRate: 16000 });
        try {
            await ctx.resume();
            await ctx.audioWorklet.addModule('/james-microphone.js');
        } catch (error) {
            if (attempt !== this.version) return false;
            throw error;
        }
        if (this.mic !== stream) return false;
        const node = new AudioWorkletNode(ctx, 'james-microphone');
        node.port.onmessage = ({ data }) => {
            if (this.mic !== stream || this.socket?.readyState !== WebSocket.OPEN) return;
            const audio = { data: btoa(String.fromCharCode(...new Uint8Array(data))), mimeType: 'audio/pcm;rate=16000' };
            this.socket.send(JSON.stringify({ realtimeInput: { audio } }));
        };
        ctx.createMediaStreamSource(stream).connect(node).connect(ctx.destination);
        return true;
    }

    stopMic() {
        if (!this.mic) return;
        this.mic.getTracks().forEach(t => t.stop());
        this.mic = undefined;
        void this.input?.close();
        if (!this.closed && this.socket?.readyState === WebSocket.OPEN) {
            this.activity();
            this.socket.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
        }
    }

    private play(data: string) {
        const pcm = new Int16Array(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer);
        const buffer = this.output.createBuffer(1, pcm.length, 24000);
        const samples = buffer.getChannelData(0);
        for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i] / 32768;
        const node = this.output.createBufferSource();
        node.buffer = buffer;
        node.connect(this.analyser);
        node.onended = () => {
            this.sources.delete(node);
            if (!this.closed && !this.sources.size && !this.waiting) this.ui.busy(false);
        };
        if (!this.sources.size) {
            this.ui.busy(true);
            const wave = new Float32Array(this.analyser.fftSize);
            const tick = () => {
                this.analyser.getFloatTimeDomainData(wave);
                this.ui.level(this.sources.size ? Math.min(1, Math.max(...wave) * 3) : 0);
                if (this.sources.size) this.frame = requestAnimationFrame(tick);
            };
            cancelAnimationFrame(this.frame);
            this.frame = requestAnimationFrame(tick);
        }
        this.sources.add(node);
        const start = Math.max(this.until, this.output.currentTime);
        node.start(start);
        this.until = start + buffer.duration;
    }

    private silence() {
        this.sources.forEach(s => s.stop());
        this.sources.clear();
        this.until = 0;
        cancelAnimationFrame(this.frame);
        this.ui.level(0);
    }

    close(message = '') {
        if (this.closed) return;
        this.closed = true;
        this.disconnect();
        this.credentials = undefined;
        this.handle = undefined;
        this.history = [];
        void this.output.close();
        this.ui.end(message);
    }
}
