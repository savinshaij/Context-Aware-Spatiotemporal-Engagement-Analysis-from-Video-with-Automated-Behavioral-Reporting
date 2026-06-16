"use client";

import { motion } from "framer-motion";
import { VideoRecorder } from "../components/VideoRecorder";
import { useEffect } from "react";

export default function Home() {
  useEffect(() => {
    localStorage.removeItem("analysis_result");
    fetch("/api/clear-result").catch(() => {});
  }, []);
  return (
    <div className="min-h-screen bg-neo-bg font-sans flex flex-col pt-12 pb-24 px-4 sm:px-6">
      <main className="flex-1 w-full max-w-7xl mx-auto flex flex-col">
        
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="inline-block relative">
            <span className="absolute -left-3 -bottom-2 w-full h-full bg-neo-peach rounded-2xl -z-10"></span>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-neutral-900 bg-white px-6 py-3 rounded-2xl border border-neutral-200">
              Live Engagement Analysis
            </h1>
          </div>
          <p className="mt-8 text-lg text-neutral-500 max-w-2xl mx-auto">
            Record a video feed to instantly analyze engagement, boredom, confusion, and frustration metrics through AI models.
          </p>
        </motion.div>

        <motion.div
           initial={{ opacity: 0, y: 20 }}
           animate={{ opacity: 1, y: 0 }}
           transition={{ delay: 0.2 }}
        >
          <VideoRecorder />
        </motion.div>

        {/* Development only bypass */}
        <div className="mt-8 text-center flex flex-col items-center gap-2">
          <p className="text-sm text-neutral-400">Want to skip recording for now?</p>
          <a href="/dashboard" className="inline-flex items-center gap-2 px-6 py-2 rounded-full font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-600 transition-colors">
            Go directly to Dashboard (Analyse)
          </a>
        </div>

      </main>
    </div>
  );
}
