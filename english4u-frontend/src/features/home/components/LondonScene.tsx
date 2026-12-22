// Background for the portrait. Keep the centre open for the live model.
export function LondonScene() {
    return (
        <svg viewBox="0 0 560 410" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="london-scene">
            <defs>
                <linearGradient id="sky" x2="0" y2="1">
                    <stop stopColor="#91caff"/><stop offset="1" stopColor="#eef9ff"/>
                </linearGradient>
                <g id="spire">
                    <path d="M0 0h14v-39h-2v-8l-3-6-2-21-2 21-3 6v8H0Z"/>
                    <path d="M2-36h10M3-32h8M4-29v22m6-22v22" stroke="#d2e8ff" opacity=".65" strokeWidth="2"/>
                </g>
            </defs>
            <path fill="url(#sky)" d="M0 0h560v410H0z"/>
            <g fill="#fff" opacity=".57">
                <path d="M0 182h163q-3-10-20-10-12-24-38-13-19-38-50-13-31-10-40 19H0Z"/>
                <path d="M560 108H391q6-11 22-9 8-14 27-12 13-24 39-14 20-30 50-9 14-5 31 7Z"/>
                <path d="M560 231H330q10-12 41-10 13-24 42-14 16-25 47-16 30-37 63-1 20-3 37 11Z"/>
            </g>
            <g fill="none" stroke="#376db2" strokeWidth="2" strokeLinecap="round">
                <path d="M151 111q7 0 10 5 2-7 10-10m7 27q5 0 8 4 1-5 6-7m205 24q5 0 8 4 1-5 6-7"/>
            </g>
            <path fill="#95bfed" d="M0 255h21v-17h10v18h19v19h86v-24h10v-9h20v23h13v-39h27v74h177v-55h19v-23h24v32h19v-15h34v28h29v-25h25v-20h9v-12h4v12h10v38h14v150H0Z"/>
            <g transform="translate(463 248)" fill="none" stroke="#659ad4">
                <circle r="85" strokeWidth="3"/><circle r="78"/>
                {Array.from({length: 26}, (_, i) => (
                    <g key={i} transform={'rotate(' + i * 360 / 26 + ')'}>
                        <path d="M0 0L10-78" strokeWidth=".9"/>
                        <rect x="-4" y="-90" width="8" height="5" rx="2" fill="#659ad4"/>
                    </g>
                ))}
                <path d="M-37 102 0 0l34 102" strokeWidth="7"/><circle r="7" fill="#4479b4"/>
            </g>
            <g transform="translate(91 72)">
                <path d="M-21 243V84h42v159" fill="#568bc8"/>
                <path d="M-21 243V84H8v159" fill="#79a8e0"/>
                <path d="M-24 110h48v7h-48zm0 50h48v6h-48zm0 16h48v5h-48zM-25 104l4-17h42l4 17zm7-28 13-43h10l13 43z" fill="#38679f"/>
                <path d="M-5 37 0 0l5 37M-19 87V68l6 12h26l6-12v19Z" fill="#4074af"/>
                <path d="M-13 88v11m6-11v11m7-11v11m7-11v11m6-11v11" stroke="#bad6f4" strokeWidth="3"/>
                <circle cy="138" r="18" fill="#ffefce" stroke="#355c90" strokeWidth="3"/>
                <circle cy="138" r="14" fill="none" stroke="#b88340" strokeDasharray="1 2.65" strokeWidth="2"/>
                <path d="M-7 132 0 138l9-7" stroke="#38587c" strokeWidth="2.5" fill="none"/>
                {[-15,-9,-3,3,9,15].map(x=><path key={x} d={'M'+x+' 187v53'} stroke="#3769a0" strokeWidth="3"/>)}
            </g>
            <path fill="#4c80ba" d="M0 286h135v-10h34v15h38v30h141v-18h90v-12h43v-12h30v21h49v110H0z"/>
            <g fill="#3a689f">
                {[5,39,63,106,140,170,408,470,510,545].map(x=><use key={x} href="#spire" x={x} y={x<200 ? 308 : 332}/>)}
            </g>
            <path d="M0 305h210v70H0zm370 14h190v56H370z" fill="#35669e"/>
            <path d="M0 325h210m160 15h190" stroke="#83add8" strokeDasharray="5 6" strokeWidth="21"/>
        </svg>
    )
}
