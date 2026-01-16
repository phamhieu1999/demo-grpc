#!/bin/bash

echo "🔍 Kiểm tra MongoDB..."

# Kiểm tra xem MongoDB đã chạy chưa
if nc -z localhost 27017 2>/dev/null; then
    echo "✅ MongoDB đã đang chạy trên port 27017"
    exit 0
fi

# Thử start MongoDB với các cách khác nhau
echo "🔄 Đang thử khởi động MongoDB..."

# Cách 1: Docker
if command -v docker &> /dev/null; then
    echo "📦 Sử dụng Docker..."
    docker run -d --name demo-grpc-mongodb -p 27017:27017 mongo:7 2>/dev/null && echo "✅ MongoDB đã khởi động bằng Docker" && exit 0
fi

# Cách 2: systemd (Linux)
if command -v systemctl &> /dev/null; then
    echo "🔧 Thử start MongoDB service..."
    sudo systemctl start mongod 2>/dev/null && sleep 2 && nc -z localhost 27017 && echo "✅ MongoDB đã khởi động" && exit 0
fi

# Cách 3: mongod trực tiếp
if command -v mongod &> /dev/null; then
    echo "🚀 Khởi động mongod trực tiếp..."
    mongod --fork --logpath /tmp/mongod.log 2>/dev/null && sleep 2 && nc -z localhost 27017 && echo "✅ MongoDB đã khởi động" && exit 0
fi

echo "❌ Không thể tự động khởi động MongoDB"
echo "💡 Vui lòng khởi động MongoDB thủ công:"
echo "   - Docker: docker run -d -p 27017:27017 mongo:7"
echo "   - Hoặc cài đặt và start MongoDB service"
exit 1

