import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'memory_pilot_budgets', versionKey: false })
export class MemoryPilotBudgetDocument {
  @Prop({ type: String, required: true }) _id!: string;
  @Prop({ type: String, required: true }) scopeHash!: string;
  @Prop({ type: String, required: true }) ownerId!: string;
  @Prop({ type: String, required: true }) grimorioId!: string;
  @Prop({ type: Date, required: true }) windowStart!: Date;
  @Prop({ type: Number, required: true }) requestCount!: number;
  @Prop({ type: Number, required: true }) inputTokens!: number;
  @Prop({ type: Number, required: true }) outputTokens!: number;
  @Prop({ type: Number, required: true }) costMicrounits!: number;
}
export type MemoryPilotBudgetHydratedDocument = HydratedDocument<MemoryPilotBudgetDocument>;
export const MemoryPilotBudgetSchema = SchemaFactory.createForClass(MemoryPilotBudgetDocument);
MemoryPilotBudgetSchema.index({ scopeHash: 1, windowStart: 1 }, { unique: true });
MemoryPilotBudgetSchema.index({ ownerId: 1, grimorioId: 1 });

@Schema({ collection: 'memory_pilot_budget_reservations', versionKey: false })
export class MemoryPilotBudgetReservationDocument {
  @Prop({ type: String, required: true }) _id!: string;
  @Prop({ type: String, required: true }) budgetId!: string;
  @Prop({ type: String, required: true }) attemptKey!: string;
  @Prop({ type: Number, required: true }) reservedInputTokens!: number;
  @Prop({ type: Number, required: true }) reservedOutputTokens!: number;
  @Prop({ type: Number, required: true }) reservedCostMicrounits!: number;
  @Prop({ type: Boolean, required: true }) reconciled!: boolean;
}
export const MemoryPilotBudgetReservationSchema = SchemaFactory.createForClass(
  MemoryPilotBudgetReservationDocument,
);
MemoryPilotBudgetReservationSchema.index({ budgetId: 1, attemptKey: 1 }, { unique: true });
