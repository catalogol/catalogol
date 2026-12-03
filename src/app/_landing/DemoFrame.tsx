"use client";
import { DEMO_HREF } from "./config";
import { PhoneFrame } from "./PhoneFrame";

export function DemoFrame() {
  return (
    <PhoneFrame escalar={false}>
      <div className="flex h-full flex-col bg-white">
        <div className="flex h-[7%] shrink-0 items-end justify-between px-7 pb-1 text-[10px] font-semibold text-black"><span>9:41</span><span>●●● ▮</span></div>
        <iframe
          src={DEMO_HREF}
          title="Loja demonstração"
          loading="lazy"
          className="min-h-0 w-full flex-1 bg-white"
          onLoad={(e) => {
            try {
              const d = e.currentTarget.contentDocument;
              if (!d) return;
              const st = d.createElement("style");
              st.textContent = "html{scrollbar-width:none}::-webkit-scrollbar{display:none}";
              d.head.appendChild(st);
            } catch { /* ignora */ }
          }}
        />
      </div>
    </PhoneFrame>
  );
}
