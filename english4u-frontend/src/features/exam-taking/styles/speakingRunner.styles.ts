export const jamesRoomStyles = `.james-room { position:relative; display:grid; place-items:center; overflow:hidden; border-radius:16px; height:clamp(280px,42vh,460px); background:#eee2d4 url(/images/speaking-room.webp) center/100% 100% no-repeat; margin-bottom:20px; }
.james-status { display:flex; align-items:center; gap:9px; position:absolute; left:14px; bottom:14px; padding:8px 14px; color:white; background:rgba(12,32,58,.86); border-radius:10px; font-weight:600; }
.james-wave { height:20px; display:flex; align-items:center; gap:2px; }
.james-wave i { width:3px; max-height:64px; transform:scaleY(.32); background:white; border-radius:4px; }
`;

export const speakingRunnerStyles = `
.speaking-room .speaking-countdown.ant-btn {
    position:relative;
    isolation:isolate;
    overflow:hidden;
    width:min(100%,340px);
    height:52px;
    padding:0 clamp(8px,2vw,18px);
    gap:clamp(6px,1vw,12px);
    border:0;
    border-radius:12px;
    background:#123877;
    color:white;
    font-size:clamp(13px,1.3vw,15px);
    font-weight:600;
    box-shadow:none;
}
.speaking-countdown::before {
    content:'';
    position:absolute;
    inset:0;
    z-index:-1;
    transform-origin:left;
    background:#175bd8;
    animation:speaking-fill 3s linear both;
}
.speaking-countdown .speaking-countdown-number {
    display:grid;
    place-items:center;
    width:28px;
    height:28px;
    border-radius:50%;
    background:white;
    color:#1548a0;
    font-variant-numeric:tabular-nums;
    animation:speaking-tick .25s ease-out;
}
.speaking-countdown .anticon { margin-left:auto; }
@keyframes speaking-fill { from { transform:scaleX(0); } to { transform:scaleX(1); } }
@keyframes speaking-tick { from { transform:translateY(4px) scale(.85); } }
@media(prefers-reduced-motion:reduce) {
    .speaking-countdown::before,.speaking-countdown .speaking-countdown-number { animation:none; }
}
@media(max-width:400px) {
    .speaking-countdown .anticon { display:none; }
}

.speaking-runner-page-toolbar {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-width: 0;
    height: 100%;
}

.speaking-runner-back-button {
    width: 40px;
    height: 40px;
    flex: 0 0 40px;
    border-radius: 12px;
    border: 1px solid #bfdbfe;
    background: linear-gradient(135deg, #ffffff 0%, #eff6ff 100%);
    color: #0f172a;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);
}

.speaking-runner-back-button:hover {
    border-color: #93c5fd !important;
    background: #eff6ff !important;
    color: #1d4ed8 !important;
}

.speaking-runner-title-block {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    flex: 1;
}

.speaking-runner-title-accent {
    width: 4px;
    height: 30px;
    flex: 0 0 4px;
    border-radius: 999px;
    background: linear-gradient(180deg, #2563eb 0%, #0ea5e9 100%);
    box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.1);
}

.speaking-runner-page-title {
    min-width: 0;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: #0f172a;
    font-weight: 800;
    font-size: 1.08rem;
    letter-spacing: -0.02em;
}

.speaking-runner-header-meta {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
}

.speaking-runner-header-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 12px;
    border-radius: 999px;
    border: 1px solid #dbeafe;
    background: #ffffff;
    color: #334155;
    font-size: 0.85rem;
    font-weight: 600;
}

.speaking-runner-skill-chip {
    border-color: #fecaca;
    background: #fef2f2;
    color: #dc2626;
}

.speaking-runner-part-chip {
    border-color: #bfdbfe;
    background: #eff6ff;
    color: #1d4ed8;
}

.speaking-runner-header-submit {
    height: 40px;
    border-radius: 12px;
    padding-inline: 16px;
    flex-shrink: 0;
}

.speaking-runner-main-grid {
    align-items: flex-start;
}

.speaking-runner-sidebar-col {
    align-self: stretch;
}

.speaking-runner-sidebar-card {
    border-radius: 20px;
}

.speaking-runner-sidebar-card .ant-card-body {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.speaking-runner-prompt-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    overflow-y: auto;
    padding-right: 4px;
}

.speaking-runner-right-stack {
    width: 100%;
}

@media (max-width: 1080px) {
    .speaking-runner-page-toolbar {
        flex-wrap: wrap;
        align-items: flex-start;
        height: auto;
    }

    .speaking-runner-title-block {
        min-width: min(100%, 320px);
    }

    .speaking-runner-header-meta {
        order: 3;
        width: 100%;
        flex-wrap: wrap;
    }

    .speaking-runner-header-submit {
        margin-left: auto;
    }
}

@media (min-width: 1200px) {
    .speaking-runner-sidebar-card {
        position: sticky;
        top: 12px;
    }

    .speaking-runner-prompt-list {
        max-height: calc(100vh - 320px);
    }
}

.speaking-room.ant-card { border-radius:20px; overflow:hidden; }
.speaking-room > .ant-card-body { padding:clamp(14px,2vw,24px); }
.speaking-room-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:16px; color:#142b4e; font-size:18px; }
.speaking-room-head span { color:#154aa8; background:#eaf2ff; border-radius:8px; padding:5px 10px; font-size:14px; font-weight:600; }
${jamesRoomStyles}
.speaking-actions .ant-btn { min-height:44px; border-radius:10px; font-weight:600; box-shadow:none; }
.speaking-runner-prompt-list .ant-btn:disabled { background:white; border-color:#e1e8f0; }
.speaking-runner-prompt-list .ant-btn.speaking-current { background:#eff6ff; border-color:#5283df; }
.speaking-runner-prompt-list { gap:8px; }
@media(max-width:1199px) {
    .speaking-runner-sidebar-col { order:2; }
    .speaking-runner-prompt-list { max-height:300px; }
}
@media(max-width:600px) {
    .james-room { height:260px; background-size:145% 100%; }
    .james-status { font-size:12px; left:8px; bottom:8px; }
    .speaking-actions,.speaking-actions .ant-space-item,.speaking-actions .ant-btn { width:100%; }
}
`;

