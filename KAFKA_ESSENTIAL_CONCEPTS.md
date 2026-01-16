# Kafka: Những Điều Quan Trọng Cần Biết

## 📋 Tổng Quan

Tài liệu này tổng hợp các concepts quan trọng về Kafka mà developers cần nắm vững khi làm việc với Kafka trong microservices architecture.

---

## 🎯 1. Topics và Partitions

### **Topic**
- **Định nghĩa**: Category hoặc feed name mà messages được publish vào
- **Ví dụ**: `user.created`, `order.processed`, `payment.completed`

### **Partition**
- **Định nghĩa**: Topic được chia thành nhiều partitions để scale
- **Lợi ích**:
  - **Parallelism**: Nhiều consumers có thể đọc từ các partitions khác nhau
  - **Scalability**: Có thể tăng số partitions khi cần
  - **Ordering**: Messages trong cùng partition được đảm bảo thứ tự

### **Ví dụ:**
```
Topic: user.created
├── Partition 0: [msg1, msg2, msg3]
├── Partition 1: [msg4, msg5, msg6]
└── Partition 2: [msg7, msg8, msg9]
```

**Lưu ý:**
- Messages trong cùng partition có thứ tự
- Messages giữa các partitions không có thứ tự
- Key được dùng để route message vào partition (hash(key) % numPartitions)

---

## 👥 2. Consumer Groups

### **Định nghĩa**
- Nhóm consumers cùng làm việc để consume messages từ một topic
- Mỗi partition chỉ được assign cho 1 consumer trong group

### **Ví dụ:**
```
Topic: user.created (3 partitions)
Consumer Group: user-service-group
├── Consumer 1 → Partition 0
├── Consumer 2 → Partition 1
└── Consumer 3 → Partition 2
```

### **Lợi ích:**
- **Load balancing**: Messages được phân phối đều
- **Fault tolerance**: Nếu 1 consumer down, partitions được reassign
- **Scalability**: Thêm consumers để tăng throughput

### **Cấu hình trong NestJS:**
```typescript
consumer: {
  groupId: 'user-service-consumer', // Consumer group ID
  // ...
}
```

---

## 📍 3. Offset Management

### **Offset**
- **Định nghĩa**: Vị trí của consumer trong partition
- **Ví dụ**: Offset 5 = đã đọc 5 messages từ đầu partition

### **Offset Storage**
- **Kafka**: Lưu offset trong `__consumer_offsets` topic
- **Auto commit**: Tự động commit offset sau mỗi interval
- **Manual commit**: Commit thủ công sau khi xử lý xong

### **Cấu hình:**
```typescript
consumer: {
  groupId: 'user-service-consumer',
  // Auto commit (default)
  allowAutoTopicCreation: true,
  
  // Manual commit (recommended for exactly-once)
  // sessionTimeout: 30000,
  // heartbeatInterval: 3000,
}
```

### **Lưu ý:**
- **At-least-once**: Có thể đọc lại message nếu commit fail
- **At-most-once**: Có thể mất message nếu commit trước khi xử lý
- **Exactly-once**: Cần transactional producer + idempotent consumer

---

## 🔄 4. Replication và High Availability

### **Replication Factor**
- **Định nghĩa**: Số bản sao của mỗi partition
- **Ví dụ**: Replication factor = 3 → 1 leader + 2 followers

### **Leader và Followers**
- **Leader**: Xử lý read/write requests
- **Followers**: Replicate data từ leader
- **ISR (In-Sync Replicas)**: Replicas đang sync với leader

### **Fault Tolerance**
```
Partition 0 (Replication Factor = 3)
├── Leader: Broker 1
├── Follower: Broker 2
└── Follower: Broker 3

Nếu Broker 1 down:
→ Broker 2 hoặc 3 trở thành leader
→ Không mất dữ liệu
```

### **Cấu hình:**
```bash
# Tạo topic với replication factor
kafka-topics --create \
  --topic user.created \
  --partitions 3 \
  --replication-factor 3 \
  --bootstrap-server localhost:9092
```

---

## ⚡ 5. Performance Tuning

### **Producer Performance**

#### **Batch Size**
```typescript
producer: {
  batch: {
    size: 16384, // 16KB (default: 16KB)
  },
  linger: {
    ms: 10, // Đợi 10ms để batch nhiều messages
  },
}
```

#### **Compression**
```typescript
producer: {
  compression: {
    type: 'gzip', // gzip, snappy, lz4, zstd
  },
}
```

**Lợi ích:**
- Giảm network bandwidth
- Tăng throughput
- Trade-off: CPU usage

### **Consumer Performance**

#### **Fetch Size**
```typescript
consumer: {
  fetch: {
    min: {
      bytes: 1, // Minimum bytes to fetch
    },
    max: {
      wait: {
        ms: 500, // Max wait time
      },
    },
  },
}
```

#### **Max Poll Records**
```typescript
consumer: {
  maxPollRecords: 500, // Số messages mỗi lần poll
}
```

---

## 🔒 6. Security

### **Authentication**
- **SASL/PLAIN**: Username/password
- **SASL/SCRAM**: Secure password
- **SSL/TLS**: Certificate-based

### **Authorization**
- **ACLs**: Access Control Lists
- **Roles**: Producer, Consumer, Admin

### **Cấu hình:**
```typescript
client: {
  brokers: ['localhost:9092'],
  ssl: {
    rejectUnauthorized: false,
    ca: [fs.readFileSync('ca-cert.pem')],
  },
  sasl: {
    mechanism: 'plain',
    username: 'kafka-user',
    password: 'kafka-password',
  },
}
```

---

## 🎯 7. Exactly-Once Semantics

### **Vấn đề:**
- **At-least-once**: Có thể duplicate
- **At-most-once**: Có thể mất message
- **Exactly-once**: Mỗi message chỉ xử lý 1 lần

### **Giải pháp:**

#### **Idempotent Producer**
```typescript
producer: {
  idempotent: true, // Đảm bảo không duplicate
  maxInFlightRequests: 5,
  retries: 3,
}
```

#### **Transactional Producer**
```typescript
producer: {
  transactional: {
    id: 'unique-transactional-id',
  },
}

// Sử dụng transaction
await producer.beginTransaction();
try {
  await producer.send({ topic: 'user.created', messages: [...] });
  await producer.commitTransaction();
} catch (error) {
  await producer.abortTransaction();
}
```

---

## 📊 8. Monitoring và Metrics

### **Key Metrics**

#### **Producer Metrics**
- `record-send-rate`: Số records gửi/giây
- `record-error-rate`: Số lỗi/giây
- `request-latency-avg`: Latency trung bình

#### **Consumer Metrics**
- `records-consumed-rate`: Số records consume/giây
- `records-lag`: Số messages chưa consume
- `fetch-rate`: Số lần fetch/giây

#### **Broker Metrics**
- `bytes-in-rate`: Bytes nhận vào/giây
- `bytes-out-rate`: Bytes gửi ra/giây
- `request-rate`: Số requests/giây

### **Tools:**
- **Kafka Manager**: Web UI để quản lý
- **Kafdrop**: Web UI để xem topics và messages
- **JMX**: Java Management Extensions
- **Prometheus + Grafana**: Metrics và dashboards

---

## 🔄 9. Schema Registry

### **Vấn đề:**
- Messages là binary data
- Schema evolution (thay đổi schema theo thời gian)
- Compatibility giữa producer và consumer

### **Giải pháp:**
- **Schema Registry**: Centralized schema management
- **Avro**: Schema format phổ biến
- **Compatibility modes**: BACKWARD, FORWARD, FULL

### **Ví dụ:**
```typescript
// Producer với Avro schema
const avroMessage = {
  value: avro.encode(userData, userSchema),
  schemaId: 123,
}

// Consumer với Avro schema
const decoded = avro.decode(message.value, userSchema);
```

---

## 🗑️ 10. Retention và Cleanup

### **Retention Policies**

#### **Time-based Retention**
```bash
# Xóa messages sau 7 ngày
kafka-configs --alter \
  --topic user.created \
  --add-config retention.ms=604800000 \
  --bootstrap-server localhost:9092
```

#### **Size-based Retention**
```bash
# Xóa messages khi topic > 1GB
kafka-configs --alter \
  --topic user.created \
  --add-config retention.bytes=1073741824 \
  --bootstrap-server localhost:9092
```

### **Log Compaction**
- **Định nghĩa**: Giữ lại message mới nhất cho mỗi key
- **Use case**: State stores, changelog topics

```bash
# Enable log compaction
kafka-configs --alter \
  --topic user.state \
  --add-config cleanup.policy=compact \
  --bootstrap-server localhost:9092
```

---

## 🚀 11. Kafka Streams

### **Định nghĩa**
- Library để xử lý streams trong Kafka
- Transform, aggregate, join streams

### **Ví dụ:**
```typescript
// Aggregate orders by user
const stream = KafkaStreams.create({
  kafkaHost: 'localhost:9092',
});

stream.from('orders')
  .groupBy('userId')
  .aggregate(
    () => 0,
    (total, order) => total + order.amount,
  )
  .to('user-totals');
```

---

## 🔧 12. Best Practices

### **1. Topic Naming**
```
✅ Good: user.created, order.processed, payment.completed
❌ Bad: topic1, data, messages
```

### **2. Partition Count**
- **Rule of thumb**: Số partitions = số consumers tối đa
- **Max**: Không quá 4000 partitions per broker
- **Consider**: Throughput, latency, memory

### **3. Message Size**
- **Recommended**: < 1MB
- **Max**: 10MB (có thể config)
- **Large messages**: Sử dụng external storage (S3) và gửi reference

### **4. Consumer Lag Monitoring**
```typescript
// Monitor consumer lag
const lag = await consumer.getLag();
if (lag > threshold) {
  // Alert: Consumer lag too high
}
```

### **5. Error Handling**
```typescript
try {
  await consumer.consume();
} catch (error) {
  // Log error
  // Send to DLQ
  // Don't commit offset
}
```

### **6. Idempotency**
```typescript
// Consumer nên idempotent
async processMessage(message) {
  // Check if already processed
  if (await this.isProcessed(message.id)) {
    return; // Skip
  }
  
  // Process
  await this.handleMessage(message);
  
  // Mark as processed
  await this.markProcessed(message.id);
}
```

---

## 📈 13. Scaling Strategies

### **Horizontal Scaling**

#### **Producers**
- Thêm nhiều producer instances
- Partition key để distribute load

#### **Consumers**
- Thêm consumers vào consumer group
- Tối đa = số partitions

#### **Brokers**
- Thêm brokers để tăng capacity
- Rebalance partitions

### **Vertical Scaling**
- Tăng CPU, RAM, Disk
- Tối ưu JVM settings

---

## 🐛 14. Troubleshooting

### **Common Issues**

#### **1. Consumer Lag**
**Nguyên nhân:**
- Consumer quá chậm
- Throughput không đủ

**Giải pháp:**
- Tăng số consumers
- Tối ưu processing logic
- Tăng partitions

#### **2. Message Loss**
**Nguyên nhân:**
- Producer không retry
- Retention policy quá ngắn

**Giải pháp:**
- Enable retries
- Tăng retention time
- Check replication factor

#### **3. Duplicate Messages**
**Nguyên nhân:**
- Producer retry
- Consumer rebalance

**Giải pháp:**
- Idempotent producer
- Idempotent consumer
- Exactly-once semantics

#### **4. High Latency**
**Nguyên nhân:**
- Network issues
- Broker overload
- Large messages

**Giải pháp:**
- Check network
- Scale brokers
- Compress messages
- Tối ưu batch size

---

## 🎓 15. Advanced Concepts

### **1. Kafka Connect**
- Framework để connect Kafka với external systems
- **Source Connectors**: Import data vào Kafka
- **Sink Connectors**: Export data từ Kafka

### **2. MirrorMaker**
- Replicate data giữa các Kafka clusters
- Use case: Disaster recovery, multi-region

### **3. KSQL**
- SQL-like language cho stream processing
- Real-time analytics

### **4. Kafka Admin API**
```typescript
// Create topic
await admin.createTopics({
  topics: [{
    topic: 'user.created',
    numPartitions: 3,
    replicationFactor: 3,
  }],
});

// List topics
const topics = await admin.listTopics();
```

---

## 📚 16. Tài Liệu Tham Khảo

### **Official Documentation**
- [Kafka Documentation](https://kafka.apache.org/documentation/)
- [Kafka Streams](https://kafka.apache.org/documentation/streams/)
- [Kafka Connect](https://kafka.apache.org/documentation/#connect)

### **Confluent (Enterprise)**
- [Confluent Platform](https://docs.confluent.io/)
- [Schema Registry](https://docs.confluent.io/platform/current/schema-registry/index.html)
- [Kafka Best Practices](https://www.confluent.io/blog/)

### **Books**
- "Kafka: The Definitive Guide" by Neha Narkhede
- "Designing Event-Driven Systems" by Ben Stopford

---

## ✅ Checklist: Những Điều Cần Biết

- [x] Topics và Partitions
- [x] Consumer Groups
- [x] Offset Management
- [x] Replication và HA
- [x] Performance Tuning
- [x] Security
- [x] Exactly-Once Semantics
- [x] Monitoring
- [x] Schema Registry
- [x] Retention Policies
- [x] Kafka Streams
- [x] Best Practices
- [x] Scaling
- [x] Troubleshooting
- [x] Advanced Concepts

---

## 🎯 Tóm Tắt

Kafka là một hệ thống messaging mạnh mẽ với nhiều tính năng:

1. **Scalability**: Partitions, consumer groups
2. **Reliability**: Replication, durability
3. **Performance**: Batching, compression
4. **Flexibility**: Multiple patterns (pub/sub, request-response)
5. **Ecosystem**: Streams, Connect, Schema Registry

**Quan trọng nhất:**
- Hiểu rõ partitions và consumer groups
- Monitor consumer lag
- Implement error handling và DLQ
- Tối ưu performance
- Đảm bảo idempotency

