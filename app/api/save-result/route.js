import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

export async function POST(req) {
  try {
    const body = await req.json();
    const payloadToSave = body.result || body.data || body;

    console.log("=== DATA RECEIVED FROM NGROK ===");
    console.log(JSON.stringify(payloadToSave, null, 2));
    console.log("================================");

    const tmpDir = os.tmpdir();
    const filePath = path.join(tmpDir, `latest_result.json`);

    await fs.writeFile(filePath, JSON.stringify(payloadToSave));

    const rootFilePath = path.join(process.cwd(), 'new-result.json');
    await fs.writeFile(rootFilePath, JSON.stringify(payloadToSave, null, 2));

    return NextResponse.json({ success: true, message: 'Result saved securely' });

  } catch (error) {
    console.error('Save Result API Error:', error);
    return NextResponse.json({ error: 'Failed to save result' }, { status: 500 });
  }
}
