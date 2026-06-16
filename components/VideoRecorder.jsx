"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "./ui/card";
import { Video, StopCircle, Play, Activity, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function VideoRecorder() {
  const router = useRouter();
  const videoRef = useRef(null);
  
  // MediaRecorder states
  const [stream, setStream] = useState(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  const [isRecording, setIsRecording] = useState(false);
  const [hasRecorded, setHasRecorded] = useState(false);
  const [videoBlob, setVideoBlob] = useState(null);

  // Analysis states
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const openCamera = async () => {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 15 } },
          audio: false 
        });
        setStream(mediaStream);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err) {
        console.error("Error accessing camera:", err);
      }
    };

    openCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const toggleRecording = () => {
    if (isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setHasRecorded(true);
    } else {
      chunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp8'
      });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        setVideoBlob(blob);
      };

      mediaRecorder.start(1000); // 1 sec chunks
      setIsRecording(true);
      setHasRecorded(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setVideoBlob(file);
      setHasRecorded(true);
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
        setStream(null);
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
        videoRef.current.src = URL.createObjectURL(file);
        videoRef.current.controls = true;
      }
    }
  };

  const handleAnalyse = async () => {
    if (!videoBlob) {
      console.warn("No video blob available yet!");
      return;
    }

    setIsAnalysing(true);
    setProgress(5);

    try {
      const isMockMode = localStorage.getItem("mock_mode") === "true";
      if (isMockMode) {
        setProgress(40);
        const res = await fetch("/api/mock-result");
        const data = await res.json();
        
        if (data.ready) {
          setProgress(100);
          if (stream) stream.getTracks().forEach(track => track.stop());
          localStorage.setItem("analysis_result", JSON.stringify(data.result));
          setTimeout(() => router.push("/dashboard"), 600);
          return;
        } else {
          throw new Error("Mock API not ready or missing file.");
        }
      }

      const formData = new FormData();
      formData.append("video", videoBlob);

      setProgress(15);
      
      // Upload to mock or real Google Drive route
      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const uploadData = await uploadRes.json();
      if (!uploadData.success) {
        throw new Error(uploadData.error || "Upload failed");
      }

      setProgress(40);

      // Start Polling
      let currentProgress = 40;
      const progressInterval = setInterval(() => {
        currentProgress += (90 - currentProgress) * 0.1; 
        setProgress(Math.min(90, currentProgress));
      }, 500);

      const pollInterval = setInterval(async () => {
        try {
          const res = await fetch(`/api/get-result`);
          const data = await res.json();

          if (data.ready) {
            clearInterval(pollInterval);
            clearInterval(progressInterval);
            setProgress(100);

            // Free camera
            if (stream) {
              stream.getTracks().forEach(track => track.stop());
            }

            // Save result to local storage for the dashboard
            localStorage.setItem("analysis_result", JSON.stringify(data.result));
            
            // Redirect after a tiny delay for visual completion
            setTimeout(() => {
              router.push("/dashboard");
            }, 600);
          }
        } catch (err) {
          console.error("Polling error:", err);
        }
      }, 3000); // poll every 3 sec

    } catch (err) {
      console.error("Analysis process failed:", err);
      setIsAnalysing(false);
      setProgress(0);
      alert("Failed to analyze. Check console.");
    }
  };

  return (
    <Card className="w-full max-w-4xl mx-auto overflow-hidden bg-white shadow-[0_10px_40px_rgb(0,0,0,0.06)] relative">
      
      {/* Loading Overlay */}
      <AnimatePresence>
        {isAnalysing && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center p-8"
          >
            <Loader2 className="w-12 h-12 text-neo-mint animate-spin mb-6" />
            <h3 className="text-2xl font-bold text-neutral-800 mb-2">Analyzing Engagement...</h3>
            <p className="text-neutral-500 mb-8 max-w-md text-center">
              Processing the video feed, checking for engagement, boredom, frustration, and confusion mapping.
            </p>
            
            <div className="w-full max-w-md bg-neutral-100 h-4 rounded-full overflow-hidden border border-neutral-200">
              <motion.div 
                className="h-full bg-neo-mint transition-all duration-300 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-3 text-sm font-bold text-neutral-400">{Math.round(progress)}%</p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative aspect-video bg-neutral-900 border-b border-neutral-200">
        {!stream && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-neutral-400">
            <Video className="w-12 h-12 mb-3 opacity-50" />
            <p>Requesting camera access...</p>
          </div>
        )}
        
        <video 
          ref={videoRef}
          autoPlay 
          muted 
          playsInline
          className="w-full h-full object-cover transform scale-x-[-1]"
        />

        {/* Recording indicator */}
        {isRecording && (
          <div className="absolute top-4 left-4 flex items-center gap-2 bg-neutral-900/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-neutral-700">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
            <span className="text-white text-xs font-medium tracking-wide">REC</span>
          </div>
        )}
      </div>

      <CardContent className="p-6 md:p-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-center md:text-left">
            <h2 className="text-2xl font-bold text-neutral-800">Session Recorder</h2>
            <p className="text-neutral-500 mt-1">Capture video to run live engagement analysis models.</p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {!hasRecorded && !isRecording && (
               <div className="relative flex items-center justify-center">
                 <input 
                   type="file" 
                   accept="video/*" 
                   onChange={handleFileUpload} 
                   disabled={isAnalysing}
                   className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" 
                 />
                 <button 
                   disabled={isAnalysing}
                   className="flex items-center gap-2 px-6 py-3 rounded-full font-bold bg-white hover:bg-neutral-50 text-neutral-800 border border-neutral-200 shadow-sm transition-all"
                 >
                   Upload Video
                 </button>
               </div>
            )}
            
            {!hasRecorded && (
              <button 
                onClick={toggleRecording}
              disabled={isAnalysing}
              className={`flex items-center gap-2 px-6 py-3 rounded-full font-bold transition-all ${
                isRecording 
                  ? "bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 shadow-sm" 
                  : "bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-200 shadow-sm"
              }`}
            >
              {isRecording ? (
                <>
                  <StopCircle className="w-5 h-5" />
                  Stop Recording
                </>
              ) : (
                <>
                  <Video className="w-5 h-5" />
                  Start Recording
                </>
              )}
              </button>
            )}

            <AnimatePresence>
              {(hasRecorded && videoBlob) && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleAnalyse}
                  disabled={isAnalysing}
                  className="flex items-center gap-2 px-8 py-3 rounded-full font-bold bg-neo-mint hover:bg-[#bbf7d0] text-emerald-900 border border-emerald-300 shadow-sm transition-colors"
                >
                  <Activity className="w-5 h-5" />
                  Analyse
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
