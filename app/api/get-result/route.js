import { NextResponse } from "next/server";
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

export async function GET(req) {
  try {
    const tmpDir = os.tmpdir();
    const filePath = path.join(tmpDir, `latest_result.json`);

    try {
      const fileContent = await fs.readFile(filePath, 'utf-8');
      const finalResult = JSON.parse(fileContent);
      return NextResponse.json({ ready: true, result: finalResult });
    } catch (err) {
      // File does not exist yet
      if (err.code === 'ENOENT') {
        return NextResponse.json({ ready: false });
      }
      throw err; // rethrow other errors
    }

  } catch (error) {
    console.error("Get Result API Error:", error);
    return NextResponse.json({ error: "Failed to poll result locally" }, { status: 500 });
  }
}
