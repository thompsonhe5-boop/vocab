/* 每日口语 3 分钟 · AI 反馈设置
   把硅基流动的 API 密钥粘贴到下面 key 的引号里（只改引号里面），然后点 Commit changes。
   账户不要充值：没有余额，Key 被别人看到也扣不到钱。
   Key 留空 = 不做自动反馈，页面其它功能照常。 */
window.SPEAK_CFG = {
  key: '',

  // 下面不用改
  asrUrl: 'https://api.siliconflow.cn/v1/audio/transcriptions',
  asrModel: 'FunAudioLLM/SenseVoiceSmall',
  llmUrl: 'https://api.siliconflow.cn/v1/chat/completions',
  llmModels: ['Qwen/Qwen3-8B', 'THUDM/GLM-4-9B-0414', 'Qwen/Qwen2.5-7B-Instruct']
};
