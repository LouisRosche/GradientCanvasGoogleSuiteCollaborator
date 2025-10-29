#!/bin/bash

# Deployment script for Personalized Learning Platform
# This script helps deploy the application to Google Cloud Run

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}🚀 Personalized Learning Platform - Deployment Script${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo -e "${RED}❌ gcloud CLI is not installed${NC}"
    echo "Please install it from: https://cloud.google.com/sdk/docs/install"
    exit 1
fi

# Get project ID
PROJECT_ID=$(gcloud config get-value project 2>/dev/null)

if [ -z "$PROJECT_ID" ]; then
    echo -e "${YELLOW}No project set. Please enter your Google Cloud Project ID:${NC}"
    read -r PROJECT_ID
    gcloud config set project "$PROJECT_ID"
fi

echo -e "${GREEN}📦 Project: $PROJECT_ID${NC}"
echo ""

# Check if required secrets exist
echo "🔐 Checking required secrets..."

REQUIRED_SECRETS=(
    "google-client-id"
    "google-client-secret"
    "jwt-secret"
    "session-secret"
    "student-profiles-sheet-id"
    "pathway-templates-sheet-id"
    "content-library-sheet-id"
    "progress-tracking-sheet-id"
    "cultural-contexts-sheet-id"
)

for secret in "${REQUIRED_SECRETS[@]}"; do
    if gcloud secrets describe "$secret" &>/dev/null; then
        echo -e "  ✅ $secret exists"
    else
        echo -e "${YELLOW}  ⚠️  $secret not found. You'll need to create it.${NC}"
        echo "     gcloud secrets create $secret --data-file=-"
    fi
done

echo ""

# Ask for confirmation
echo -e "${YELLOW}This will deploy the application to Cloud Run.${NC}"
echo "Do you want to continue? (y/n)"
read -r CONFIRM

if [ "$CONFIRM" != "y" ] && [ "$CONFIRM" != "Y" ]; then
    echo "Deployment cancelled."
    exit 0
fi

echo ""
echo "🏗️  Building and deploying..."

# Submit build to Cloud Build
gcloud builds submit --config cloudbuild.yaml

echo ""
echo -e "${GREEN}✅ Deployment complete!${NC}"
echo ""

# Get service URL
SERVICE_URL=$(gcloud run services describe personalized-learning --region=us-central1 --format='value(status.url)' 2>/dev/null)

if [ -n "$SERVICE_URL" ]; then
    echo -e "${GREEN}🌐 Your application is available at:${NC}"
    echo "   $SERVICE_URL"
    echo ""
    echo -e "${GREEN}📊 Health check:${NC}"
    echo "   $SERVICE_URL/health"
    echo ""
fi

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${GREEN}✨ Deployment successful!${NC}"
