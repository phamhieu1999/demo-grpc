import axios from 'axios';

const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_HTTP_URL || 'http://localhost:3002';

console.log('🧪 Test Product Service - Lấy dữ liệu User, Cart, Order qua Kafka');
console.log('📡 Product Service:', PRODUCT_SERVICE_URL);
console.log('\n💡 Đảm bảo tất cả services đang chạy:');
console.log('   npm run start:all\n');

async function testProductKafkaAggregated() {
  try {
    // Test 1: Lấy user qua Kafka
    console.log('=== Test 1: Lấy user qua Kafka ===');
    console.log('GET /api/products/users/{userId}');
    try {
      const userResponse = await axios.get(`${PRODUCT_SERVICE_URL}/api/products/users/test-user-id`);
      console.log('✅ Response:', JSON.stringify(userResponse.data, null, 2));
    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log('⚠️  User not found (expected if no user exists)');
      } else {
        console.error('❌ Error:', error.response?.data || error.message);
      }
    }
    console.log('');

    // Test 2: Lấy cart qua Kafka
    console.log('=== Test 2: Lấy cart qua Kafka ===');
    console.log('GET /api/products/carts/{cartId}');
    try {
      const cartResponse = await axios.get(`${PRODUCT_SERVICE_URL}/api/products/carts/test-cart-id`);
      console.log('✅ Response:', JSON.stringify(cartResponse.data, null, 2));
    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log('⚠️  Cart not found (expected if no cart exists)');
      } else {
        console.error('❌ Error:', error.response?.data || error.message);
      }
    }
    console.log('');

    // Test 3: Lấy tất cả carts qua Kafka
    console.log('=== Test 3: Lấy tất cả carts qua Kafka ===');
    console.log('GET /api/products/carts?page=1&limit=10');
    const cartsResponse = await axios.get(
      `${PRODUCT_SERVICE_URL}/api/products/carts?page=1&limit=10`,
    );
    console.log('✅ Response:');
    console.log('   Total Carts:', cartsResponse.data.total);
    console.log('   Method:', cartsResponse.data.method);
    console.log('   Carts (first 2):', JSON.stringify(cartsResponse.data.carts.slice(0, 2), null, 2));
    console.log('');

    // Test 4: Lấy order qua Kafka
    console.log('=== Test 4: Lấy order qua Kafka ===');
    console.log('GET /api/products/orders/{orderId}');
    try {
      const orderResponse = await axios.get(`${PRODUCT_SERVICE_URL}/api/products/orders/test-order-id`);
      console.log('✅ Response:', JSON.stringify(orderResponse.data, null, 2));
    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log('⚠️  Order not found (expected if no order exists)');
      } else {
        console.error('❌ Error:', error.response?.data || error.message);
      }
    }
    console.log('');

    // Test 5: Lấy tất cả orders qua Kafka
    console.log('=== Test 5: Lấy tất cả orders qua Kafka ===');
    console.log('GET /api/products/orders?page=1&limit=10');
    const ordersResponse = await axios.get(
      `${PRODUCT_SERVICE_URL}/api/products/orders?page=1&limit=10`,
    );
    console.log('✅ Response:');
    console.log('   Total Orders:', ordersResponse.data.total);
    console.log('   Method:', ordersResponse.data.method);
    console.log('   Orders (first 2):', JSON.stringify(ordersResponse.data.orders.slice(0, 2), null, 2));
    console.log('');

    // Test 6: Lấy aggregated data (tất cả dữ liệu cùng lúc)
    console.log('=== Test 6: Lấy Aggregated Data (User + Cart + Order) ===');
    console.log('GET /api/products/aggregated-data?page=1&limit=10');
    const aggregatedResponse = await axios.get(
      `${PRODUCT_SERVICE_URL}/api/products/aggregated-data?page=1&limit=10`,
    );
    console.log('✅ Aggregated Response:');
    console.log('   Total Users:', aggregatedResponse.data.totalUsers);
    console.log('   Total Carts:', aggregatedResponse.data.totalCarts);
    console.log('   Total Orders:', aggregatedResponse.data.totalOrders);
    console.log('   Method:', aggregatedResponse.data.method);
    console.log('   Timestamp:', aggregatedResponse.data.timestamp);
    console.log('   Users (first 2):', JSON.stringify(aggregatedResponse.data.users.slice(0, 2), null, 2));
    console.log('   Carts (first 2):', JSON.stringify(aggregatedResponse.data.carts.slice(0, 2), null, 2));
    console.log('   Orders (first 2):', JSON.stringify(aggregatedResponse.data.orders.slice(0, 2), null, 2));
    console.log('');

    console.log('✅ Tất cả Kafka request-response tests đã hoàn thành!');
    console.log('\n📝 Kiểm tra logs của services để xem Kafka messages:');
    console.log('   - User Service: grep "Kafka request" user-service.log');
    console.log('   - Cart Service: grep "Kafka request" cart-service.log');
    console.log('   - Order Service: grep "Kafka request" order-service.log');
  } catch (error: any) {
    console.error('❌ Error:', error.response?.data || error.message);
    if (error.response?.data) {
      console.error('   Details:', JSON.stringify(error.response.data, null, 2));
    }
    process.exit(1);
  }
}

testProductKafkaAggregated();

