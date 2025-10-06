#!/bin/bash

# Unlimited Approval Monitor Setup Script

echo "🚀 Setting up Unlimited Approval Monitor..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm first."
    exit 1
fi

echo "✅ npm $(npm -v) detected"

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "✅ .env file created. Please edit it with your configuration."
else
    echo "✅ .env file already exists"
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm install

if [ $? -eq 0 ]; then
    echo "✅ Dependencies installed successfully"
else
    echo "❌ Failed to install dependencies"
    exit 1
fi

# Create logs directory
mkdir -p logs
echo "✅ Logs directory created"

# Check for required services
echo "🔍 Checking for required services..."

# Check MongoDB
if command -v mongod &> /dev/null; then
    echo "✅ MongoDB detected"
else
    echo "⚠️  MongoDB not found. Please install and start MongoDB."
fi

# Check Redis
if command -v redis-server &> /dev/null; then
    echo "✅ Redis detected"
else
    echo "⚠️  Redis not found. Please install and start Redis."
fi

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Edit .env file with your configuration"
echo "2. Start MongoDB: mongod"
echo "3. Start Redis: redis-server"
echo "4. Start the application: npm start"
echo "5. Open admin panel: http://localhost:3000/admin"
echo ""
echo "For detailed instructions, see README.md"