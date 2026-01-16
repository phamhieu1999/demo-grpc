import { Controller } from '@nestjs/common';
import { EventPattern, Payload, Ctx, KafkaContext } from '@nestjs/microservices';

@Controller()
export class KafkaConsumerService {
  // Listen to user created events
  @EventPattern('user.created')
  async handleUserCreated(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('👤 [Product Service] Received user.created event:', data);
    // Có thể cập nhật cache, thống kê, etc.
  }

  // Listen to user updated events
  @EventPattern('user.updated')
  async handleUserUpdated(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('👤 [Product Service] Received user.updated event:', data);
  }

  // Listen to user deleted events
  @EventPattern('user.deleted')
  async handleUserDeleted(@Payload() data: any, @Ctx() context: KafkaContext) {
    console.log('👤 [Product Service] Received user.deleted event:', data);
  }
}

