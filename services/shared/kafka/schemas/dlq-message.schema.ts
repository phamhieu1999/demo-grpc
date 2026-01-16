import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type DLQMessageDocument = DLQMessage & Document;

@Schema({ timestamps: true })
export class DLQMessage {
  @Prop({ required: true, index: true })
  originalTopic: string;

  @Prop({ type: Object, required: true })
  originalMessage: any;

  @Prop({
    type: {
      message: String,
      stack: String,
      name: String,
    },
    required: true,
  })
  error: {
    message: string;
    stack?: string;
    name?: string;
  };

  @Prop({ required: true })
  failedAt: string;

  @Prop({ default: 0 })
  retryCount: number;

  @Prop({ required: true, index: true })
  serviceName: string;

  @Prop({ default: false, index: true })
  reprocessed: boolean;

  @Prop()
  reprocessedAt?: string;

  @Prop()
  reprocessedBy?: string;
}

export const DLQMessageSchema = SchemaFactory.createForClass(DLQMessage);

// Indexes
DLQMessageSchema.index({ originalTopic: 1, failedAt: -1 });
DLQMessageSchema.index({ serviceName: 1, failedAt: -1 });
DLQMessageSchema.index({ reprocessed: 1, failedAt: -1 });

