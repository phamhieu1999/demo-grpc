import { Injectable, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DLQMessage, DLQMessageDocument } from './schemas/dlq-message.schema';
import { ClientKafka } from '@nestjs/microservices';

@Injectable()
export class DeadLetterQueueService {
  constructor(
    @InjectModel(DLQMessage.name, 'user') // Sử dụng connection 'user'
    private dlqModel: Model<DLQMessageDocument>,
    @Inject('KAFKA_PRODUCER') private kafkaClient: ClientKafka,
  ) {}

  /**
   * Lưu DLQ message vào database
   */
  async saveDLQMessage(data: {
    originalTopic: string;
    originalMessage: any;
    error: { message: string; stack?: string; name?: string };
    failedAt: string;
    retryCount: number;
    serviceName: string;
  }): Promise<DLQMessage> {
    const dlqMessage = new this.dlqModel(data);
    return dlqMessage.save();
  }

  /**
   * Lấy tất cả DLQ messages với pagination
   */
  async findAll(
    page: number = 1,
    limit: number = 10,
    filters?: {
      serviceName?: string;
      originalTopic?: string;
      reprocessed?: boolean;
    },
  ): Promise<{
    messages: DLQMessage[];
    total: number;
    page: number;
    limit: number;
  }> {
    const skip = (page - 1) * limit;
    const query: any = {};

    if (filters?.serviceName) {
      query.serviceName = filters.serviceName;
    }
    if (filters?.originalTopic) {
      query.originalTopic = filters.originalTopic;
    }
    if (filters?.reprocessed !== undefined) {
      query.reprocessed = filters.reprocessed;
    }

    const [messages, total] = await Promise.all([
      this.dlqModel.find(query).sort({ failedAt: -1 }).skip(skip).limit(limit).exec(),
      this.dlqModel.countDocuments(query).exec(),
    ]);

    return {
      messages,
      total,
      page,
      limit,
    };
  }

  /**
   * Lấy DLQ message theo ID
   */
  async findOne(id: string): Promise<DLQMessage | null> {
    return this.dlqModel.findById(id).exec();
  }

  /**
   * Reprocess DLQ message (gửi lại vào topic gốc)
   */
  async reprocess(id: string, userId?: string): Promise<{ success: boolean; message: string }> {
    const dlqMessage = await this.dlqModel.findById(id).exec();
    if (!dlqMessage) {
      return { success: false, message: 'DLQ message not found' };
    }

    if (dlqMessage.reprocessed) {
      return { success: false, message: 'Message already reprocessed' };
    }

    try {
      // Gửi lại vào topic gốc
      await this.kafkaClient.emit(dlqMessage.originalTopic, dlqMessage.originalMessage);

      // Đánh dấu đã reprocess
      await this.dlqModel.findByIdAndUpdate(id, {
        reprocessed: true,
        reprocessedAt: new Date().toISOString(),
        reprocessedBy: userId || 'system',
      });

      return { success: true, message: 'Message reprocessed successfully' };
    } catch (error: any) {
      return { success: false, message: `Failed to reprocess: ${error.message}` };
    }
  }

  /**
   * Xóa DLQ message
   */
  async delete(id: string): Promise<boolean> {
    const result = await this.dlqModel.findByIdAndDelete(id).exec();
    return !!result;
  }

  /**
   * Thống kê DLQ messages
   */
  async getStatistics(): Promise<{
    total: number;
    byService: Record<string, number>;
    byTopic: Record<string, number>;
    reprocessed: number;
    notReprocessed: number;
  }> {
    const [total, byService, byTopic, reprocessed, notReprocessed] = await Promise.all([
      this.dlqModel.countDocuments().exec(),
      this.dlqModel.aggregate([
        { $group: { _id: '$serviceName', count: { $sum: 1 } } },
      ]).exec(),
      this.dlqModel.aggregate([
        { $group: { _id: '$originalTopic', count: { $sum: 1 } } },
      ]).exec(),
      this.dlqModel.countDocuments({ reprocessed: true }).exec(),
      this.dlqModel.countDocuments({ reprocessed: false }).exec(),
    ]);

    return {
      total,
      byService: byService.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {} as Record<string, number>),
      byTopic: byTopic.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {} as Record<string, number>),
      reprocessed,
      notReprocessed,
    };
  }
}

