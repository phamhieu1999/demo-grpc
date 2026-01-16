import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { DeadLetterQueueService } from './dlq.service';

@Controller('api/dlq')
export class DeadLetterQueueController {
  constructor(private readonly dlqService: DeadLetterQueueService) {}

  /**
   * Lấy tất cả DLQ messages với pagination và filters
   */
  @Get()
  async findAll(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
    @Query('serviceName') serviceName?: string,
    @Query('originalTopic') originalTopic?: string,
    @Query('reprocessed') reprocessed?: string,
  ) {
    const filters: any = {};
    if (serviceName) filters.serviceName = serviceName;
    if (originalTopic) filters.originalTopic = originalTopic;
    if (reprocessed !== undefined) filters.reprocessed = reprocessed === 'true';

    const result = await this.dlqService.findAll(
      parseInt(page),
      parseInt(limit),
      filters,
    );

    return {
      messages: result.messages.map((msg: any) => ({
        id: msg._id.toString(),
        originalTopic: msg.originalTopic,
        originalMessage: msg.originalMessage,
        error: msg.error,
        failedAt: msg.failedAt,
        retryCount: msg.retryCount,
        serviceName: msg.serviceName,
        reprocessed: msg.reprocessed,
        reprocessedAt: msg.reprocessedAt,
        reprocessedBy: msg.reprocessedBy,
        createdAt: msg.createdAt?.toISOString(),
        updatedAt: msg.updatedAt?.toISOString(),
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
    };
  }

  /**
   * Lấy DLQ message theo ID
   */
  @Get(':id')
  async findOne(@Param('id') id: string) {
    const message = await this.dlqService.findOne(id);
    if (!message) {
      throw new Error('DLQ message not found');
    }

    return {
      id: (message as any)._id.toString(),
      originalTopic: message.originalTopic,
      originalMessage: message.originalMessage,
      error: message.error,
      failedAt: message.failedAt,
      retryCount: message.retryCount,
      serviceName: message.serviceName,
      reprocessed: message.reprocessed,
      reprocessedAt: message.reprocessedAt,
      reprocessedBy: message.reprocessedBy,
      createdAt: (message as any).createdAt?.toISOString(),
      updatedAt: (message as any).updatedAt?.toISOString(),
    };
  }

  /**
   * Reprocess DLQ message (gửi lại vào topic gốc)
   */
  @Post(':id/reprocess')
  @HttpCode(HttpStatus.OK)
  async reprocess(
    @Param('id') id: string,
    @Body() body?: { userId?: string },
  ) {
    const result = await this.dlqService.reprocess(id, body?.userId);
    if (!result.success) {
      throw new Error(result.message);
    }
    return result;
  }

  /**
   * Xóa DLQ message
   */
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async delete(@Param('id') id: string) {
    const success = await this.dlqService.delete(id);
    if (!success) {
      throw new Error('DLQ message not found');
    }
    return {
      success: true,
      message: 'DLQ message deleted successfully',
    };
  }

  /**
   * Thống kê DLQ messages
   */
  @Get('statistics/summary')
  async getStatistics() {
    return await this.dlqService.getStatistics();
  }
}

