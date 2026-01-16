#!/bin/bash

echo "🔍 Kiểm tra Kafka..."

# Kiểm tra xem Kafka đã chạy chưa
if nc -z localhost 9092 2>/dev/null; then
    echo "✅ Kafka đã đang chạy trên port 9092"
    exit 0
fi

# Thử start Kafka với Docker
if command -v docker &> /dev/null; then
    echo "📦 Sử dụng Docker Compose để khởi động Kafka..."
    docker-compose up -d zookeeper kafka 2>/dev/null
    
    echo "⏳ Đang đợi Kafka khởi động..."
    sleep 10
    
    if nc -z localhost 9092 2>/dev/null; then
        echo "✅ Kafka đã khởi động thành công!"
        exit 0
    else
        echo "⚠️  Kafka có thể chưa sẵn sàng. Kiểm tra logs:"
        echo "   docker-compose logs kafka"
        exit 1
    fi
fi

echo "❌ Không thể tự động khởi động Kafka"
echo "💡 Vui lòng khởi động Kafka thủ công:"
echo "   docker-compose up -d zookeeper kafka"
exit 1

