#!/bin/bash

# Script để kiểm tra server có đang chạy không

if lsof -ti:5001,5002,3001,3002 > /dev/null 2>&1; then
    echo "✅ Services đang chạy:"
    lsof -ti:5001 > /dev/null 2>&1 && echo "   - User Service gRPC (5001)"
    lsof -ti:3001 > /dev/null 2>&1 && echo "   - User Service REST (3001)"
    lsof -ti:5002 > /dev/null 2>&1 && echo "   - Product Service gRPC (5002)"
    lsof -ti:3002 > /dev/null 2>&1 && echo "   - Product Service REST (3002)"
    ps aux | grep -E "user-service|product-service" | grep -v grep
    exit 0
else
    echo "❌ Services chưa chạy"
    echo "💡 Chạy: npm run start:all"
    exit 1
fi

