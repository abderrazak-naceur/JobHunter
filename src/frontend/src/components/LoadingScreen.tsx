type LoadingVariant = 'portfolio' | 'admin';

type LoadingScreenProps = {
  variant?: LoadingVariant;
};

/** Elegant white loading experience with the AN brand mark and a luminous blue ring. */
export default function LoadingScreen({ variant = 'portfolio' }: LoadingScreenProps) {
  const isAdmin = variant === 'admin';
  const label = isAdmin ? 'Preparazione dell’area amministrativa' : 'Preparazione del portfolio';

  return (
    <div className="jh-loading" role="status" aria-label={label} aria-busy="true" data-variant={variant}>
      <style>{`
        .jh-loading, .jh-loading * { box-sizing: border-box; }
        .jh-loading {
          --jh-navy: #0b185b;
          --jh-cyan: #08bceF;
          --jh-blue: #1552ee;
          position: relative; isolation: isolate;
          display: grid; min-height: 100svh; min-height: 100dvh; place-items: center;
          padding: 28px 22px; overflow: hidden; color: var(--jh-navy);
          background:
            radial-gradient(ellipse at 50% 45%, rgba(219,238,255,.62) 0%, rgba(255,255,255,0) 46%),
            #fff;
          font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          animation: jh-fade .55s ease-out both;
        }
        .jh-loading::before, .jh-loading::after {
          content: ""; position: absolute; z-index: -1; pointer-events: none;
          width: 78vw; height: 34vh; min-height: 190px; opacity: .72;
          filter: blur(1px); border-radius: 50%;
          background: linear-gradient(115deg, rgba(217,237,255,.04), rgba(91,167,255,.16) 52%, rgba(0,197,255,.04));
        }
        .jh-loading::before { top: -23vh; left: -25vw; transform: rotate(-17deg); }
        .jh-loading::after { right: -28vw; bottom: -25vh; transform: rotate(-17deg); }
        .jh-loader {
          position: relative; z-index: 1; width: min(100%, 480px);
          display: flex; flex-direction: column; align-items: center; text-align: center;
        }
        .jh-loader__badge {
          position: relative; display: grid; place-items: center;
          width: min(72vw, 310px); aspect-ratio: 1; border-radius: 50%;
          background:
            radial-gradient(circle at 48% 42%, rgba(255,255,255,.98) 0 43%, rgba(240,247,255,.88) 72%, rgba(224,239,255,.72) 100%);
          border: 1px solid rgba(91,164,255,.28);
          box-shadow:
            0 0 0 8px rgba(255,255,255,.78),
            0 14px 42px rgba(33,112,220,.12),
            inset 0 0 32px rgba(86,157,255,.10);
          animation: jh-badge-in .75s cubic-bezier(.2,.75,.25,1) both;
        }
        .jh-loader__ring {
          position: absolute; inset: -9px; border-radius: 50%;
          background: conic-gradient(from -35deg, var(--jh-cyan), #0798f6 28%, var(--jh-blue) 58%, rgba(21,82,238,.14) 78%, rgba(8,188,239,.18) 88%, var(--jh-cyan));
          -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px));
          mask: radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px));
          filter: drop-shadow(0 0 7px rgba(0,154,255,.48)) drop-shadow(0 0 18px rgba(21,82,238,.22));
          animation: jh-ring-turn 5.5s linear infinite;
        }
        .jh-loader__orbit-track {
          position: absolute; z-index: 3; inset: -9px;
          border-radius: 50%; pointer-events: none;
          animation: jh-orbit 5.5s linear infinite;
          will-change: transform;
        }
        .jh-loader__orbit {
          position: absolute; top: 0; left: 50%;
          width: 13px; height: 13px; border-radius: 50%;
          transform: translate(-50%, -50%);
          background: #fff; border: 2px solid #35d9ff;
          box-shadow: 0 0 8px #27d7ff, 0 0 20px rgba(0,145,255,.85), 0 0 34px rgba(0,145,255,.35);
        }
        .jh-loader__logo-wrap {
          position: relative; z-index: 2; display: grid; place-items: center;
          width: 76%; height: 68%; border-radius: 50%;
          background: radial-gradient(ellipse at 50% 55%, rgba(255,255,255,.94), rgba(255,255,255,.22) 76%);
        }
        .jh-loader__wordmark {
          display: block; width: 100%; max-height: 172px; height: auto;
          object-fit: contain; overflow: visible;
          filter: drop-shadow(0 5px 10px rgba(15,55,125,.10));
          animation: jh-logo-breathe 3.8s ease-in-out infinite;
        }
        .jh-loader__status {
          margin: 48px 0 0; color: var(--jh-navy);
          font-size: clamp(20px, 4.2vw, 30px); line-height: 1.2;
          font-weight: 700; letter-spacing: -.035em;
        }
        .jh-loader__progress {
          position: relative; width: min(100%, 390px); height: 12px; margin-top: 42px;
          overflow: hidden; border-radius: 999px;
          border: 1px solid rgba(87,133,196,.28);
          background: linear-gradient(90deg, #e9eef6, #dfe6f1);
          box-shadow: inset 0 1px 3px rgba(22,54,105,.08), 0 5px 16px rgba(35,105,200,.08);
        }
        .jh-loader__progress span {
          position: absolute; inset: 0 auto 0 0; width: 42%; border-radius: inherit;
          background: linear-gradient(90deg, #2dd4f4 0%, #079af5 55%, #1552ee 100%);
          box-shadow: 0 0 12px rgba(0,165,255,.55), 0 0 24px rgba(0,165,255,.22);
          animation: jh-progress 1.9s cubic-bezier(.55,.05,.35,.95) infinite;
        }
        .jh-loader__dots { display: flex; align-items: center; gap: 14px; margin-top: 28px; }
        .jh-loader__dots span {
          width: 9px; height: 9px; border-radius: 50%; background: #dce3ed;
          animation: jh-dot 1.15s ease-in-out infinite;
        }
        .jh-loader__dots span:nth-child(2) { background: #078ff4; animation-delay: .16s; box-shadow: 0 0 12px rgba(0,143,244,.32); }
        .jh-loader__dots span:nth-child(3) { animation-delay: .32s; }
        @keyframes jh-fade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes jh-badge-in { from { opacity: 0; transform: scale(.94) translateY(10px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes jh-ring-turn { to { transform: rotate(360deg); } }
        @keyframes jh-orbit { to { transform: rotate(360deg); } }
        @keyframes jh-logo-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.025); } }
        @keyframes jh-progress { 0% { transform: translateX(-115%); } 55% { transform: translateX(135%); } 100% { transform: translateX(280%); } }
        @keyframes jh-dot { 0%, 80%, 100% { opacity: .45; transform: translateY(0) scale(.86); } 40% { opacity: 1; transform: translateY(-4px) scale(1); } }
        @media (max-width: 480px) {
          .jh-loader__status { margin-top: 38px; }
          .jh-loader__progress { margin-top: 32px; }
          .jh-loader__badge { width: min(70vw, 270px); }
        }
        @media (prefers-reduced-motion: reduce) {
          .jh-loading, .jh-loader__badge, .jh-loader__ring, .jh-loader__orbit-track,
          .jh-loader__wordmark, .jh-loader__progress span, .jh-loader__dots span { animation: none; }
        }
      `}</style>

      <div className="jh-loader" aria-hidden="true">
        <div className="jh-loader__badge" data-testid="loading-spinner">
          <div className="jh-loader__ring" data-testid="loading-ring" />
          <div className="jh-loader__orbit-track" data-testid="loading-orbit"><span className="jh-loader__orbit" /></div>
          <div className="jh-loader__logo-wrap">
            <img className="jh-loader__wordmark" data-testid="loading-logo" src="/brand/an-logo.svg" alt="Logo AN — Abderrazak Naceur" />
          </div>
        </div>
        <p className="jh-loader__status">{isAdmin ? 'Preparazione area riservata…' : 'Caricamento in corso…'}</p>
        <div className="jh-loader__progress" role="progressbar" aria-label="Caricamento" aria-valuetext="In corso" data-testid="loading-progress">
          <span />
        </div>
        <div className="jh-loader__dots" data-testid="loading-dots"><span /><span /><span /></div>
      </div>
    </div>
  );
}
