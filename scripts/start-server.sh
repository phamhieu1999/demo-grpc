#!/bin/bash

# Script để khởi động gRPC server

echo "🔍 Kiểm tra server gRPC..."

# Kiểm tra xem server đã chạy chưa
if lsof -ti:5000 > /dev/null 2>&1; then
    echo "✅ Server đã đang chạy trên port 5000"
    exit 0
fi

# Kiểm tra xem có build chưa
if [ ! -d "dist" ] || [ ! -f "dist/services/user-service/main.js" ]; then
    echo "📦 Đang build project..."
    npm run build
fi

# Kiểm tra MongoDB
if ! nc -z localhost 27017 2>/dev/null; then
    echo "⚠️  MongoDB chưa chạy. Đang thử khởi động..."
    ./start-mongodb.sh 2>/dev/null || echo "⚠️  Vui lòng khởi động MongoDB thủ công"
fi

# Khởi động servers
echo "🚀 Đang khởi động services..."
npm run start:all > server.log 2>&1 &

# Đợi server khởi động
echo "⏳ Đang đợi server khởi động..."
for i in {1..10}; do
    sleep 1
    if grep -q "User Service started\|Product Service started" server.log 2>/dev/null; then
        echo "✅ Services đã khởi động thành công!"
        exit 0
    fi
    if grep -q "Error\|error\|failed" server.log 2>/dev/null; then
        echo "❌ Server khởi động thất bại. Xem server.log để biết chi tiết."
        tail -20 server.log
        exit 1
    fi
done

echo "⚠️  Server có thể chưa sẵn sàng. Kiểm tra server.log để biết thêm."
tail -10 server.log
exit 0

