"use client";
import { useEffect, useState } from "react";
export function ReadingProgress() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const article = document.querySelector("#lesson-content article");
    if (!article) return;
    const update = () => {
      const rect = article.getBoundingClientRect();
      const available = Math.max(1, rect.height - window.innerHeight + 140);
      setProgress(Math.round(Math.max(0, Math.min(1, (140 - rect.top) / available)) * 100));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const observer = new ResizeObserver(update); observer.observe(article);
    return () => { window.removeEventListener("scroll", update); window.removeEventListener("resize", update); observer.disconnect(); };
  }, []);
  return <div className="hl-reading-progress"><div className="hl-reading-label"><span>Tiến độ đọc · Sách sử sống</span><span>{progress}%</span></div><progress max={100} value={progress} aria-label="Tiến độ đọc bài học" /></div>;
}
