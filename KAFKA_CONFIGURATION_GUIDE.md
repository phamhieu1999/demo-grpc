# Kafka Configuration Guide - Best Practices

## 📋 Tổng Quan

Hướng dẫn cấu hình Kafka cho production với các best practices.

---

## ⚙️ 1. Producer Configuration

### **Recommended Settings**

```typescript
producer: {
  // Idempotent producer (exactly-once)
  idempotent: true,
  maxInFlightRequests: 5,
  
  // Retry configuration
  retries: 3,
  retry: {
    retries: 3,
    initialRetryTime: 100,
    multiplier: 2,
    maxRetryTime: 1000,
  },
  
  // Batching
  batch: {
    size: 16384, // 16KB
  },
  linger: {
    ms: 10, // Wait 10ms to batch
  },
  
  // Compression
  compression: {
    type: 'gzip', // gzip, snappy, lz4, zstd
  },
  
  // Acks (reliability)
  acks: 'all', // Wait for all replicas (most reliable)
  // acks: 1, // Wait for leader only (faster)
  // acks: 0, // Fire and forget (fastest, least reliable)
  
  // Timeout
  requestTimeout: 30000, // 30 seconds
  deliveryTimeout: 120000, // 2 minutes
}
```

### **Trade-offs:**

| Setting | Reliability | Performance | Use Case |
|---------|------------|-------------|----------|
| `acks: 'all'` | ⭐⭐⭐ | ⭐ | Critical data |
| `acks: 1` | ⭐⭐ | ⭐⭐ | Standard |
| `acks: 0` | ⭐ | ⭐⭐⭐ | Metrics, logs |

---

## 📥 2. Consumer Configuration

### **Recommended Settings**

```typescript
consumer: {
  groupId: 'user-service-consumer',
  
  // Auto commit (simpler, but less control)
  // allowAutoTopicCreation: true,
  
  // Manual commit (more control, exactly-once)
  // enableAutoCommit: false,
  
  // Session and heartbeat
  sessionTimeout: 30000, // 30 seconds
  heartbeatInterval: 3000, // 3 seconds
  
  // Fetch configuration
  fetch: {
    min: {
      bytes: 1,
    },
    max: {
      wait: {
        ms: 500, // Max wait 500ms
      },
    },
  },
  
  // Max poll records
  maxPollRecords: 500,
  
  // Offset reset (when no offset exists)
  autoOffsetReset: 'earliest', // 'earliest' or 'latest'
  
  // Isolation level (read committed/uncommitted)
  isolationLevel: 'read_committed', // For transactions
}
```

### **Auto vs Manual Commit:**

**Auto Commit:**
```typescript
// Simple, but may lose messages
consumer: {
  enableAutoCommit: true,
  autoCommitInterval: 5000, // Commit every 5s
}
```

**Manual Commit:**
```typescript
// More control, exactly-once possible
consumer: {
  enableAutoCommit: false,
}

// In handler
@MessagePattern('user.get.byId')
async handleMessage(@Payload() data: any, @Ctx() context: KafkaContext) {
  try {
    await this.processMessage(data);
    // Commit after successful processing
    const offset = context.getMessage().offset;
    await context.getConsumer().commitOffsets([{
      topic: context.getTopic(),
      partition: context.getPartition(),
      offset: offset + 1,
    }]);
  } catch (error) {
    // Don't commit on error
  }
}
```

---

## 🏗️ 3. Topic Configuration

### **Recommended Settings**

```bash
# Create topic với best practices
kafka-topics --create \
  --topic user.created \
  --partitions 3 \
  --replication-factor 3 \
  --config retention.ms=604800000 \
  --config retention.bytes=1073741824 \
  --config compression.type=producer \
  --config min.insync.replicas=2 \
  --bootstrap-server localhost:9092
```

### **Key Settings:**

- **Partitions**: 3-10 (tùy throughput)
- **Replication Factor**: 3 (production), 1 (dev)
- **Retention**: 7 days hoặc 1GB
- **Min In-Sync Replicas**: 2 (cho replication factor 3)

---

## 🔒 4. Security Configuration

### **SASL/PLAIN**

```typescript
client: {
  brokers: ['localhost:9092'],
  sasl: {
    mechanism: 'plain',
    username: 'kafka-user',
    password: 'kafka-password',
  },
  ssl: {
    rejectUnauthorized: false,
    ca: [fs.readFileSync('ca-cert.pem')],
  },
}
```

### **ACLs (Access Control Lists)**

```bash
# Allow producer
kafka-acls --add \
  --allow-principal User:producer \
  --operation Write \
  --topic user.created \
  --bootstrap-server localhost:9092

# Allow consumer
kafka-acls --add \
  --allow-principal User:consumer \
  --operation Read \
  --consumer-group user-service-group \
  --bootstrap-server localhost:9092
```

---

## 📊 5. Monitoring Configuration

### **JMX Metrics**

```bash
# Enable JMX
export KAFKA_JMX_OPTS="-Dcom.sun.management.jmxremote \
  -Dcom.sun.management.jmxremote.port=9999 \
  -Dcom.sun.management.jmxremote.authenticate=false \
  -Dcom.sun.management.jmxremote.ssl=false"
```

### **Key Metrics to Monitor**

1. **Producer:**
   - `record-send-rate`
   - `record-error-rate`
   - `request-latency-avg`

2. **Consumer:**
   - `records-consumed-rate`
   - `records-lag-max`
   - `fetch-rate`

3. **Broker:**
   - `bytes-in-rate`
   - `bytes-out-rate`
   - `request-rate`

---

## 🎯 6. Performance Tuning

### **Producer Tuning**

```typescript
// High throughput
producer: {
  batch: {
    size: 32768, // 32KB
  },
  linger: {
    ms: 20, // Wait longer
  },
  compression: {
    type: 'snappy', // Fast compression
  },
}

// Low latency
producer: {
  batch: {
    size: 0, // No batching
  },
  linger: {
    ms: 0, // No waiting
  },
  compression: {
    type: 'none', // No compression
  },
}
```

### **Consumer Tuning**

```typescript
// High throughput
consumer: {
  fetch: {
    min: {
      bytes: 1024, // Fetch more
    },
  },
  maxPollRecords: 1000, // Process more
}

// Low latency
consumer: {
  fetch: {
    min: {
      bytes: 1, // Fetch immediately
    },
    max: {
      wait: {
        ms: 0, // No waiting
      },
    },
  },
  maxPollRecords: 1, // Process one at a time
}
```

---

## ⚠️ 7. Common Pitfalls

### **1. Too Many Partitions**
- ❌ 1000+ partitions per topic
- ✅ 3-10 partitions (tùy use case)

### **2. Small Batch Size**
- ❌ batch.size = 1024 (1KB)
- ✅ batch.size = 16384 (16KB) hoặc lớn hơn

### **3. No Compression**
- ❌ compression.type = 'none'
- ✅ compression.type = 'gzip' hoặc 'snappy'

### **4. Auto Commit với Long Processing**
- ❌ Auto commit trong khi xử lý lâu
- ✅ Manual commit sau khi xử lý xong

### **5. Ignoring Consumer Lag**
- ❌ Không monitor consumer lag
- ✅ Monitor và alert khi lag cao

---

## 📝 8. Environment-Specific Configs

### **Development**

```typescript
// Fast, simple
producer: {
  acks: 1,
  retries: 1,
  compression: {
    type: 'none',
  },
}

consumer: {
  autoOffsetReset: 'latest',
  enableAutoCommit: true,
}
```

### **Production**

```typescript
// Reliable, optimized
producer: {
  acks: 'all',
  idempotent: true,
  retries: 3,
  compression: {
    type: 'gzip',
  },
}

consumer: {
  autoOffsetReset: 'earliest',
  enableAutoCommit: false, // Manual commit
  isolationLevel: 'read_committed',
}
```

---

## ✅ Checklist

- [ ] Producer: Idempotent enabled
- [ ] Producer: Appropriate acks setting
- [ ] Producer: Compression enabled
- [ ] Consumer: Manual commit (production)
- [ ] Consumer: Appropriate fetch settings
- [ ] Topics: Correct partition count
- [ ] Topics: Replication factor >= 3
- [ ] Security: SASL/SSL configured
- [ ] Monitoring: Metrics enabled
- [ ] Retention: Appropriate policy

---

## 🎯 Tóm Tắt

**Producer:**
- Idempotent + acks='all' cho reliability
- Batching + compression cho performance
- Retry cho fault tolerance

**Consumer:**
- Manual commit cho exactly-once
- Appropriate fetch settings
- Monitor lag

**Topics:**
- Right partition count
- Replication factor >= 3
- Appropriate retention

**Security:**
- SASL authentication
- SSL encryption
- ACLs authorization

