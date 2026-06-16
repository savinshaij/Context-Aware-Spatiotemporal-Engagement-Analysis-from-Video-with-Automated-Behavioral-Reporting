import os
import time
import json
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

# =======================================================================
# KAGGLE / COLAB GOOGLE DRIVE INTEGRATION
# =======================================================================
# To run this in Kaggle/Colab, you need to authenticate.
# 
# For Google Colab, uncomment these lines:
# from google.colab import auth
# auth.authenticate_user()
#
# For Kaggle, follow the standard Google Drive API authentication flow
# or Kaggle's built-in Google Cloud integration.
# =======================================================================

# 1. Initialize Drive API
# If you are authenticated, this will build the service.
drive_service = build('drive', 'v3')

def load_mock_result_template():
    """
    Loads the sample JSON from 'result format.json' locally.
    In Kaggle, ensure 'result format.json' is uploaded to your dataset or working directory.
    """
    try:
        with open('result format.json', 'r') as f:
            return json.load(f)
    except Exception as e:
        print("Error loading result format.json:", e)
        # Fallback dummy data if file is missing
        return [{
            "id": "dummy-uuid",
            "name": "Person 1",
            "summary": {"avg_engagement": 2.5, "stability": 0.8, "total_events": 10},
            "timeline": [],
            "events": []
        }]

def find_pending_videos():
    """Find video files uploaded by the Next.js frontend to Drive."""
    results = drive_service.files().list(
        q="name contains 'video_' and (name contains '.webm' or name contains '.mp4') and trashed=false",
        fields="files(id, name)"
    ).execute()
    return results.get('files', [])

def check_if_result_exists(job_id):
    """Check if we already generated a result for this job."""
    result_name = f"result_{job_id}.json"
    results = drive_service.files().list(
        q=f"name='{result_name}' and trashed=false",
        fields="files(id, name)"
    ).execute()
    return len(results.get('files', [])) > 0

def upload_result(job_id, result_data):
    """Uploads the computed JSON result to Google Drive."""
    file_name = f"result_{job_id}.json"
    local_path = f"./{file_name}"
    
    # Save the output locally first
    with open(local_path, 'w') as f:
        json.dump(result_data, f)
        
    file_metadata = {'name': file_name}
    media = MediaFileUpload(local_path, mimetype='application/json')
    
    file = drive_service.files().create(
        body=file_metadata,
        media_body=media,
        fields='id'
    ).execute()
    
    print(f"✅ Uploaded result for Job {job_id} to Google Drive! File ID: {file.get('id')}")

def process_video(job_id):
    """
    Main analysis block.
    In the real app, you would download the video, run your AI models, and compute engagement.
    For this sample, we just use the mock result template and map the Job ID.
    """
    result_template = load_mock_result_template()
    
    # Map the unique jobId to our result so Next.js UI knows it matches
    for person in result_template:
        person['id'] = job_id
        
    return result_template

def main_loop():
    print("🚀 Starting Kaggle Polling Worker...")
    print("Waiting for videos from Next.js...")

    while True:
        try:
            videos = find_pending_videos()
            for video in videos:
                name = video.get('name')
                
                # Extract the jobId from "video_{jobId}.webm"
                if name.startswith('video_') and (name.endswith('.webm') or name.endswith('.mp4')):
                    job_id = name.split('video_')[1].split('.')[0]
                    
                    if not check_if_result_exists(job_id):
                        print(f"📥 Found new video: {name} (Job ID: {job_id})")
                        
                        # 1. Processing Video (simulate delay)
                        print("⚙️ Processing video with AI model...")
                        time.sleep(5) 
                        
                        # 2. Get Analysis Results
                        result_data = process_video(job_id)
                        
                        # 3. Upload JSON back to Drive
                        print("📤 Uploading results back to Drive...")
                        upload_result(job_id, result_data)
                        
            # Poll every 10 seconds
            time.sleep(10)
        except Exception as e:
            print(f"Polling error: {e}")
            time.sleep(10)

if __name__ == "__main__":
    main_loop()
