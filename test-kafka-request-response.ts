import axios from 'axios';

const USER_SERVICE_URL = process.env.USER_SERVICE_HTTP_URL || 'http://localhost:3001';
const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_HTTP_URL || 'http://localhost:3002';

console.log('🧪 Test Kafka Request-Response Pattern');
console.log('📡 User Service:', USER_SERVICE_URL);
console.log('📡 Product Service:', PRODUCT_SERVICE_URL);
console.log('\n💡 Đảm bảo cả 2 services đang chạy và Kafka đã khởi động');
console.log('   npm run start:all');
console.log('   ./start-kafka.sh\n');

async function testKafkaRequestResponse() {
  try {
    // Step 1: Tạo user trước
    console.log('=== Step 1: Tạo user ===');
    const createUserResponse = await axios.post(`${USER_SERVICE_URL}/api/users`, {
      name: 'Kafka Request User',
      email: `kafka-request-${Date.now()}@example.com`,
      age: 28,
    });
    const userId = createUserResponse.data.id;
    console.log('✅ User created:', userId);
    console.log('   ID:', userId);
    console.log('   Name:', createUserResponse.data.name);
    console.log('   Email:', createUserResponse.data.email);
    console.log('');

    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Step 2: Product Service lấy user qua Kafka
    console.log('=== Step 2: Product Service lấy user qua Kafka ===');
    console.log('📨 Product Service → Kafka → User Service');
    console.log('   Request: user.get.byId');
    console.log('');

    const getUserResponse = await axios.get(
      `${PRODUCT_SERVICE_URL}/api/products/users/${userId}`,
    );
    console.log('✅ Response từ User Service qua Kafka:');
    console.log(JSON.stringify(getUserResponse.data, null, 2));
    console.log('');

    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Step 3: Product Service lấy tất cả users qua Kafka
    console.log('=== Step 3: Product Service lấy tất cả users qua Kafka ===');
    console.log('📨 Product Service → Kafka → User Service');
    console.log('   Request: user.get.all');
    console.log('');

    // Tạo product trước để có ID
    const createProductResponse = await axios.post(`${PRODUCT_SERVICE_URL}/api/products`, {
      name: 'Test Product for Kafka',
      description: 'Product để test Kafka request-response',
      price: 5000000,
      stock: 20,
      category: 'Test',
    });
    const productId = createProductResponse.data.id;

    const getAllUsersResponse = await axios.get(
      `${PRODUCT_SERVICE_URL}/api/products/${productId}/users-kafka`,
    );
    console.log('✅ Response từ User Service qua Kafka:');
    console.log('   Product:', getAllUsersResponse.data.product.name);
    console.log('   Total Users:', getAllUsersResponse.data.totalUsers);
    console.log('   Method:', getAllUsersResponse.data.method);
    console.log('   Users (first 2):', JSON.stringify(getAllUsersResponse.data.users.slice(0, 2), null, 2));
    console.log('');

    console.log('✅ Tất cả Kafka request-response tests đã hoàn thành!');
    console.log('\n📝 Kiểm tra logs của services để xem Kafka messages:');
    console.log('   - User Service logs: grep "Kafka request" user-service.log');
    console.log('   - Product Service logs: grep "Kafka" product-service.log');
  } catch (error: any) {
    console.error('❌ Error:', error.response?.data || error.message);
    if (error.response?.data) {
      console.error('   Details:', JSON.stringify(error.response.data, null, 2));
    }
    process.exit(1);
  }
}

testKafkaRequestResponse();

