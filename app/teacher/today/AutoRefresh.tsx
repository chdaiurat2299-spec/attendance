"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export default function AutoRefresh({ seconds = 300 }: { seconds?: number }) {
  const router = useRouter();
  const last = useRef(Date.now());

  useEffect(() => {
    const refresh = () => {
      last.current = Date.now();
      router.refresh();
    };

    // รีเฟรชตามรอบ เฉพาะตอนที่แท็บแสดงอยู่หน้าจอ
    const id = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, seconds * 1000);

    // กลับมาเปิดแท็บ: รีเฟรชทันทีถ้าข้อมูลเก่าเกินรอบที่กำหนด
    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - last.current >= seconds * 1000
      ) {
        refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, seconds]);

  return null;
}