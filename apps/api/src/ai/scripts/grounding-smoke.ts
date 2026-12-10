import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { GeminiProvider } from '../gemini.provider';

async function main() {
  const provider = new GeminiProvider(new ConfigService());
  const result = await provider.searchHistory('Trình bày bối cảnh và ý nghĩa của Hội nghị Diên Hồng thời Trần. Tìm nguồn bảo tàng hoặc nghiên cứu lịch sử.');
  console.log(JSON.stringify({ answer: result.answer, sources: result.sources, searchQueries: result.searchQueries, hasSearchEntryPoint: !!result.searchEntryPoint }, null, 2));
  if (!result.answer || !result.sources.length) throw new Error('GROUNDING EVIDENCE MISSING');
  console.log('A28D3 GROUNDING SMOKE PASS');
}
main().catch(e => { console.error(e instanceof Error ? e.message : 'Grounding failed'); process.exitCode = 1; });
