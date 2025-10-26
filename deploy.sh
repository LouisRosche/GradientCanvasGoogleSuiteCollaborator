#!/bin/bash

# Quick deployment script for Canvas-Google Sync to Cloud Run
# Usage: ./deploy.sh

set -e

echo "========================================="
echo " Canvas-Google Sync Deployment Script"
echo "========================================="
echo ""

PROJECT_ID="disco-sky-v8"
SERVICE_NAME="gradient-canvas-sync"
REGION="us-central1"

echo "Project: $PROJECT_ID"
echo "Service: $SERVICE_NAME"
echo "Region: $REGION"
echo ""

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo "Error: gcloud CLI is not installed"
    echo "Install it from: https://cloud.google.com/sdk/docs/install"
    exit 1
fi

# Set project
echo "Setting gcloud project..."
gcloud config set project $PROJECT_ID

# Check if APIs are enabled
echo ""
echo "Checking required APIs..."
REQUIRED_APIS=(
    "sheets.googleapis.com"
    "drive.googleapis.com"
    "firestore.googleapis.com"
    "cloudbuild.googleapis.com"
    "run.googleapis.com"
)

for api in "${REQUIRED_APIS[@]}"; do
    if ! gcloud services list --enabled | grep -q "$api"; then
        echo "Enabling $api..."
        gcloud services enable $api
    else
        echo "✓ $api is enabled"
    fi
done

# Check if Firestore is initialized
echo ""
echo "Checking Firestore..."
if ! gcloud firestore databases list 2>/dev/null | grep -q "(default)"; then
    echo "Creating Firestore database..."
    gcloud firestore databases create --region=$REGION
else
    echo "✓ Firestore database exists"
fi

# Build and deploy
echo ""
echo "Building and deploying to Cloud Run..."
echo "This may take a few minutes..."
echo ""

gcloud run deploy $SERVICE_NAME \
    --source . \
    --region $REGION \
    --platform managed \
    --allow-unauthenticated \
    --memory 512Mi \
    --cpu 1 \
    --timeout 300 \
    --min-instances 0 \
    --max-instances 10 \
    --set-env-vars "NODE_ENV=production,GOOGLE_CLOUD_PROJECT_ID=$PROJECT_ID,GOOGLE_CLOUD_PROJECT_NUMBER=708398853721,DEFAULT_CANVAS_DOMAIN=gradient.instructure.com,SYNC_INTERVAL_MINUTES=15"

# Get service URL
echo ""
echo "Getting service URL..."
SERVICE_URL=$(gcloud run services describe $SERVICE_NAME --region $REGION --format 'value(status.url)')

echo ""
echo "========================================="
echo " Deployment Successful!"
echo "========================================="
echo ""
echo "Service URL: $SERVICE_URL"
echo ""
echo "Next steps:"
echo "1. Visit Google Cloud Console: https://console.cloud.google.com/apis/credentials?project=$PROJECT_ID"
echo "2. Create or update OAuth 2.0 credentials"
echo "3. Add authorized redirect URI: $SERVICE_URL/api/auth/google/callback"
echo "4. Add authorized JavaScript origin: $SERVICE_URL"
echo "5. Update secrets with your OAuth credentials:"
echo "   echo -n 'YOUR_CLIENT_ID' | gcloud secrets create google-client-id --data-file=-"
echo "   echo -n 'YOUR_CLIENT_SECRET' | gcloud secrets create google-client-secret --data-file=-"
echo "6. Update the service to use secrets:"
echo "   gcloud run services update $SERVICE_NAME --region $REGION --set-secrets 'GOOGLE_CLIENT_ID=google-client-id:latest,GOOGLE_CLIENT_SECRET=google-client-secret:latest'"
echo ""
echo "Visit your app: $SERVICE_URL"
echo ""
