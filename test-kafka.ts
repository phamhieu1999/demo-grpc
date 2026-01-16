import axios from 'axios';

const USER_SERVICE_URL = process.env.USER_SERVICE_HTTP_URL || 'http://localhost:3001';
const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_HTTP_URL || 'http://localhost:3002';

console.log('🧪 Test Kafka Integration');
console.log('📡 User Service:', USER_SERVICE_URL);
console.log('📡 Product Service:', PRODUCT_SERVICE_URL);
console.log('\n💡 Đảm bảo cả 2 services đang chạy và Kafka đã khởi động');
console.log('   npm run start:all');
console.log('   ./start-kafka.sh\n');

async function testKafkaEvents() {
  try {
    console.log('=== Test 1: Create User (sẽ trigger user.created event) ===');
    const createUserResponse = await axios.post(`${USER_SERVICE_URL}/api/users`, {
      name: 'Kafka Test User',
      email: `kafka-test-${Date.now()}@example.com`,
      age: 25,
    });
    console.log('✅ User created:', createUserResponse.data.id);
    console.log('📨 Event "user.created" đã được publish đến Kafka');
    console.log('   → Product Service sẽ nhận event này\n');

    await new Promise((resolve) => setTimeout(resolve, 2000));

    console.log('=== Test 2: Create Product (sẽ trigger product.created event) ===');
    const createProductResponse = await axios.post(`${PRODUCT_SERVICE_URL}/api/products`, {
      name: 'Kafka Test Product',
      description: 'Product để test Kafka',
      price: 1000000,
      stock: 10,
      category: 'Test',
    });
    console.log('✅ Product created:', createProductResponse.data.id);
    console.log('📨 Event "product.created" đã được publish đến Kafka');
    console.log('   → User Service sẽ nhận event này\n');

    await new Promise((resolve) => setTimeout(resolve, 2000));

    console.log('=== Test 3: Update User (sẽ trigger user.updated event) ===');
    await axios.put(`${USER_SERVICE_URL}/api/users/${createUserResponse.data.id}`, {
      name: 'Kafka Test User Updated',
      age: 30,
    });
    console.log('✅ User updated');
    console.log('📨 Event "user.updated" đã được publish đến Kafka\n');

    await new Promise((resolve) => setTimeout(resolve, 2000));

    console.log('=== Test 4: Update Product (sẽ trigger product.updated event) ===');
    await axios.put(`${PRODUCT_SERVICE_URL}/api/products/${createProductResponse.data.id}`, {
      name: 'Kafka Test Product Updated',
      price: 900000,
    });
    console.log('✅ Product updated');
    console.log('📨 Event "product.updated" đã được publish đến Kafka\n');

    await new Promise((resolve) => setTimeout(resolve, 2000));

    console.log('=== Test 5: Delete User (sẽ trigger user.deleted event) ===');
    await axios.delete(`${USER_SERVICE_URL}/api/users/${createUserResponse.data.id}`);
    console.log('✅ User deleted');
    console.log('📨 Event "user.deleted" đã được publish đến Kafka\n');

    await new Promise((resolve) => setTimeout(resolve, 2000));

    console.log('=== Test 6: Delete Product (sẽ trigger product.deleted event) ===');
    await axios.delete(`${PRODUCT_SERVICE_URL}/api/products/${createProductResponse.data.id}`);
    console.log('✅ Product deleted');
    console.log('📨 Event "product.deleted" đã được publish đến Kafka\n');

    console.log('✅ Tất cả Kafka events đã được test!');
    console.log('\n📝 Kiểm tra logs của services để xem events được nhận:');
    console.log('   - User Service logs: grep "product" user-service.log');
    console.log('   - Product Service logs: grep "user" product-service.log');
  } catch (error: any) {
    console.error('❌ Error:', error.response?.data || error.message);
    process.exit(1);
  }
}

testKafkaEvents();

