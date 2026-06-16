import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
  try {
    const filePath = path.join(process.cwd(), "result.json");
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    const content = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(content);
    return NextResponse.json({ ready: true, result: parsed });
  } catch (error) {
    console.error("Mock API Error:", error);
    return NextResponse.json({ error: "Failed to read" }, { status: 500 });
  }
}
