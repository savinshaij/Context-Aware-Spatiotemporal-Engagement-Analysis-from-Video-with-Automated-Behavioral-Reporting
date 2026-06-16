"use client";

import { Card, CardContent } from "./ui/card";
import { Activity, Clock } from "lucide-react";
import { motion } from "framer-motion";

export function PersonCard({ person, totalSeconds, avgEngagement, hexImage }) {
  const safePerson = person || "Unknown";
  let avatarUrl = `https://api.dicebear.com/7.x/notionists/svg?seed=${safePerson.replace(/\s+/g, '')}&backgroundColor=e0f2fe`;

  if (hexImage) {
    try {
      const bytes = new Uint8Array(hexImage.length / 2);
      for (let i = 0; i < hexImage.length; i += 2) {
        bytes[i / 2] = parseInt(hexImage.substr(i, 2), 16);
      }
      let binary = '';
      const len = bytes.byteLength;
      for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      avatarUrl = `data:image/jpeg;base64,${window.btoa(binary)}`;
    } catch (err) {
      console.error("Failed to decode hex image:", err);
    }
  }


  return (
    <Card className="bg-neo-sky/30 border-neo-sky">
      <CardContent className="pt-6 flex flex-col sm:flex-row items-center gap-6">
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 15 }}
          className="w-24 h-24 rounded-full overflow-hidden border-4 border-white shadow-sm bg-white shrink-0"
        >
          <img src={avatarUrl} alt={`${person} avatar`} className="w-full h-full object-cover" />
        </motion.div>
        
        <div className="flex-1 text-center sm:text-left">
          <h2 className="text-3xl font-bold text-neutral-800">{person}</h2>
          <p className="text-neutral-500 mt-1 flex items-center justify-center sm:justify-start">
            Research Subject Profile
          </p>
        </div>

        <div className="flex gap-4 w-full sm:w-auto mt-4 sm:mt-0 justify-center">
          <div className="flex flex-col items-center justify-center bg-white px-5 py-3 rounded-2xl shadow-sm border border-neutral-100">
            <div className="flex items-center gap-2 text-neutral-500 mb-1">
              <Clock className="w-4 h-4 text-neo-mint" />
              <span className="text-sm font-medium">Duration</span>
            </div>
            <span className="text-2xl font-bold">{totalSeconds}s</span>
          </div>

          <div className="flex flex-col items-center justify-center bg-white px-5 py-3 rounded-2xl shadow-sm border border-neutral-100">
            <div className="flex items-center gap-2 text-neutral-500 mb-1">
              <Activity className="w-4 h-4 text-blue-400" />
              <span className="text-sm font-medium">Avg Engagement</span>
            </div>
            <span className="text-2xl font-bold">{avgEngagement}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
