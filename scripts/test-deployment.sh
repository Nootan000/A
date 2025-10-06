#!/bin/bash

# Test Deployment Script for Unlimited Approval Monitor

echo "🧪 Testing Unlimited Approval Monitor Deployment..."

# Check if .env exists
if [ ! -f .env ]; then
    echo "❌ .env file not found. Please run setup.sh first."
    exit 1
fi

echo "✅ .env file found"

# Load environment variables
source .env

# Check required environment variables
REQUIRED_VARS=("RPC_URL_WS" "RPC_URL_HTTP" "TOKEN_ADDRESS" "SPENDER_ADDRESS" "MONGODB_URI" "REDIS_URL" "TELEGRAM_BOT_TOKEN" "TELEGRAM_CHAT_ID" "ADMIN_PASSWORD")

for var in "${REQUIRED_VARS[@]}"; do
    if [ -z "${!var}" ]; then
        echo "❌ Required environment variable $var is not set"
        exit 1
    fi
done

echo "✅ All required environment variables are set"

# Test MongoDB connection
echo "🔍 Testing MongoDB connection..."
if command -v mongosh &> /dev/null; then
    mongosh --eval "db.runCommand('ping')" --quiet
    if [ $? -eq 0 ]; then
        echo "✅ MongoDB connection successful"
    else
        echo "❌ MongoDB connection failed"
        exit 1
    fi
else
    echo "⚠️  mongosh not found, skipping MongoDB test"
fi

# Test Redis connection
echo "🔍 Testing Redis connection..."
if command -v redis-cli &> /dev/null; then
    redis-cli ping > /dev/null 2>&1
    if [ $? -eq 0 ]; then
        echo "✅ Redis connection successful"
    else
        echo "❌ Redis connection failed"
        exit 1
    fi
else
    echo "⚠️  redis-cli not found, skipping Redis test"
fi

# Test RPC connection
echo "🔍 Testing RPC connection..."
if command -v curl &> /dev/null; then
    HTTP_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
        -H "Content-Type: application/json" \
        -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
        "$RPC_URL_HTTP")
    
    if [ "$HTTP_RESPONSE" = "200" ]; then
        echo "✅ HTTP RPC connection successful"
    else
        echo "❌ HTTP RPC connection failed (HTTP $HTTP_RESPONSE)"
        exit 1
    fi
else
    echo "⚠️  curl not found, skipping RPC test"
fi

# Test Telegram bot
echo "🔍 Testing Telegram bot..."
if command -v curl &> /dev/null; then
    TELEGRAM_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" \
        "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/getMe")
    
    if [ "$TELEGRAM_RESPONSE" = "200" ]; then
        echo "✅ Telegram bot connection successful"
    else
        echo "❌ Telegram bot connection failed (HTTP $TELEGRAM_RESPONSE)"
        exit 1
    fi
else
    echo "⚠️  curl not found, skipping Telegram test"
fi

# Test application startup
echo "🔍 Testing application startup..."
timeout 10s npm start > /dev/null 2>&1 &
APP_PID=$!

sleep 5

if kill -0 $APP_PID 2>/dev/null; then
    echo "✅ Application started successfully"
    kill $APP_PID
else
    echo "❌ Application failed to start"
    exit 1
fi

echo ""
echo "🎉 All tests passed! The application is ready for deployment."
echo ""
echo "To start the application:"
echo "  npm start"
echo ""
echo "To access the admin panel:"
echo "  http://localhost:3000/admin"
echo ""
echo "To check health status:"
echo "  curl http://localhost:3000/api/health"