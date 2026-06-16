import { NextResponse } from "next/server";
import { uploadToDrive, getFileLink } from "../../../lib/googleDrive";
import fs from "fs/promises";
import path from "path";
import os from "os";
import { execSync } from "child_process";
import ffmpeg from "fluent-ffmpeg";

// Resolve ffmpeg binary path robustly.
// Turbopack rewrites ffmpeg-static's path to /ROOT/... which doesn't exist at runtime.
function resolveFfmpegPath() {
  try {
    // Try ffmpeg-static first
    const staticPath = require("ffmpeg-static");
    if (staticPath && require("fs").existsSync(staticPath)) {
      return staticPath;
    }
  } catch (_) {}
  try {
    // Fallback: system-installed ffmpeg
    const systemPath = execSync("which ffmpeg", { encoding: "utf-8" }).trim();
    if (systemPath) return systemPath;
  } catch (_) {}
  throw new Error("ffmpeg binary not found. Install ffmpeg or ffmpeg-static.");
}

ffmpeg.setFfmpegPath(resolveFfmpegPath());

// Helper function to compress video
function compressVideo(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .outputOptions([
        "-vcodec libx264",
        "-crf 28", // Good balance between quality and file size
        "-preset fast" // Speed up compression
      ])
      .save(outputPath)
      .on("end", resolve)
      .on("error", reject);
  });
}

export async function POST(req) {
  try {
    const formData = await req.formData();
    const file = formData.get("video");

    if (!file) {
      return NextResponse.json({ error: "No video file uploaded." }, { status: 400 });
    }

    // Convert to ArrayBuffer -> Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Generate Job ID
    const jobId = Math.random().toString(36).substring(2, 15);
    
    // Create temporary paths
    const tmpDir = os.tmpdir();
    const inputPath = path.join(tmpDir, `input_${jobId}.webm`);
    const outputPath = path.join(tmpDir, `output_${jobId}.mp4`);

    // Clear old result to avoid fetching it immediately
    await fs.unlink(path.join(tmpDir, `latest_result.json`)).catch(() => {});

    try {
      // Write buffer to file so ffmpeg can read it
      await fs.writeFile(inputPath, buffer);

      // Compress video
      console.log(`Compressing video for job ${jobId}...`);
      await compressVideo(inputPath, outputPath);
      console.log(`Video compression finished for job ${jobId}.`);

      // Read compressed file into buffer
      const compressedBuffer = await fs.readFile(outputPath);

      const fileName = `video_${jobId}.mp4`;

      // Upload compressed video
      const fileId = await uploadToDrive(compressedBuffer, fileName);
      const url = await getFileLink(fileId);

      return NextResponse.json({ 
        success: true, 
        job_id: jobId,
        video_url: url 
      });
    } finally {
      // Clean up temp files
      await fs.unlink(inputPath).catch((err) => console.error("Error removing temp input:", err));
      await fs.unlink(outputPath).catch((err) => console.error("Error removing temp output:", err));
    }
  } catch (error) {
    console.error("Upload API Error:", error);
    return NextResponse.json({ error: "Failed to upload video" }, { status: 500 });
  }
}
