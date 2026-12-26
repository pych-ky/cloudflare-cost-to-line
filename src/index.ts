// Worker入口

export { NotificationStore } from './notifications.ts';

export default {
  // 日次通知の登録
  async scheduled(controller, _env, ctx): Promise<void> {
    await ctx.exports.NotificationStore.getByName('notifications').enqueueDaily(controller.scheduledTime);
  },
} satisfies ExportedHandler<Env>;
