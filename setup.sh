#!/bin/bash

# Quick Setup Script for Unlimited Approval Monitor
# This script helps you get started quickly

echo "🚀 Unlimited Approval Monitor - Quick Setup"
echo "==========================================="

# Create logs directory
echo "📁 Creating logs directory..."
mkdir -p logs

# Copy environment file if it doesn't exist
if [ ! -f .env ]; then
    echo "📋 Creating .env file from example..."
    cp .env.example .env
    echo "✅ .env file created - please edit it with your configuration"
    echo ""
    echo "⚠️  IMPORTANT: You must configure the following variables in .env:"
    echo "   - ETHEREUM_RPC_WSS (WebSocket RPC URL)"
    echo "   - ETHEREUM_RPC_HTTP (HTTP RPC URL)"  
    echo "   - TOKEN_ADDRESS (Token to monitor)"
    echo "   - SPENDER_ADDRESS (Your deployed spender contract)"
    echo "   - TELEGRAM_BOT_TOKEN (Your Telegram bot token)"
    echo "   - TELEGRAM_CHAT_ID (Your Telegram chat ID)"
    echo "   - ADMIN_PASSWORD (Strong password for admin panel)"
    echo ""
else
    echo "✅ .env file already exists"
fi

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

echo "📦 Node.js version: $(node --version)"

# Install dependencies
echo "📥 Installing dependencies..."
npm install

if [ $? -eq 0 ]; then
    echo "✅ Dependencies installed successfully"
else
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo ""
echo "🔧 Quick Start Checklist:"
echo "========================"
echo "□ 1. Edit .env file with your configuration"
echo "□ 2. Start Redis server"
echo "□ 3. Start MongoDB or PostgreSQL server"
echo "□ 4. Deploy spender contract using Remix IDE"
echo "□ 5. Update SPENDER_ADDRESS in .env"
echo "□ 6. Configure Telegram bot (see README.md)"
echo "□ 7. Run: npm start"
echo ""
echo "📚 For detailed instructions, see README.md"
echo ""
echo "🚀 To start the application:"
echo "   npm start"
echo ""
echo "🔗 Admin panel will be available at:"
echo "   http://localhost:3000/admin"
echo ""

# Check for common services
echo "🔍 Checking for required services..."

# Check Redis
if command -v redis-cli &> /dev/null; then
    if redis-cli ping &> /dev/null; then
        echo "✅ Redis is running"
    else
        echo "⚠️  Redis is installed but not running"
        echo "   Start with: redis-server"
    fi
else
    echo "⚠️  Redis not found. Install and start Redis server"
    echo "   Docker: docker run -d --name redis -p 6379:6379 redis:alpine"
fi

# Check MongoDB
if command -v mongod &> /dev/null; then
    echo "✅ MongoDB is available"
else
    echo "⚠️  MongoDB not found (optional if using PostgreSQL)"
fi

# Check PostgreSQL
if command -v psql &> /dev/null; then
    echo "✅ PostgreSQL is available"
else
    echo "⚠️  PostgreSQL not found (optional if using MongoDB)"
fi

echo ""
echo "🎉 Setup completed! Edit .env and run 'npm start' when ready."