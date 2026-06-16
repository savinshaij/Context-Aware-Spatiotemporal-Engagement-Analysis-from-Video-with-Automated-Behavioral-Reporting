"use client";

import { useEffect, useState } from "react";
import { Database } from "lucide-react";

export function DevToggle() {
    const [isMock, setIsMock] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        setIsMock(localStorage.getItem("mock_mode") === "true");
    }, []);

    const toggle = () => {
        const newVal = !isMock;
        setIsMock(newVal);
        localStorage.setItem("mock_mode", newVal ? "true" : "false");
    };

    if (!mounted) return null;

    return (
        <div 
            className="fixed bottom-4 right-4 z-[9999] bg-white p-1 rounded-full shadow-lg border border-neutral-200 flex items-center justify-center cursor-pointer transition-all hover:shadow-xl hover:-translate-y-1 group" 
            onClick={toggle}
            title={isMock ? 'Mock API Active' : 'Live API Active'}
        >
            <div className={`p-3 rounded-full flex items-center justify-center transition-colors ${isMock ? 'bg-neo-mint text-emerald-800' : 'bg-neutral-100 text-neutral-400'}`}>
                <Database className="w-5 h-5" />
            </div>
        </div>
    );
}
