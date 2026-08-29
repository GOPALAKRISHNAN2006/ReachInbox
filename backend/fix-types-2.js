const fs = require('fs');

// 1. app.ts BullMQAdapter cast
let appTs = fs.readFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/app.ts', 'utf8');
appTs = appTs.replace(/new BullMQAdapter\(emailQueue\)/, 'new BullMQAdapter(emailQueue) as any');
fs.writeFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/app.ts', appTs);

// 2. elasticsearch.service.ts
let esTs = fs.readFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/integrations/elasticsearch/elasticsearch.service.ts', 'utf8');
esTs = esTs.replace(/await this\.client\.ping\(\)\.valueOf\(\)/, 'await this.client.ping()');
fs.writeFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/integrations/elasticsearch/elasticsearch.service.ts', esTs);

// 3. google.service.ts
let googleTs = fs.readFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/integrations/google/google.service.ts', 'utf8');
googleTs = googleTs.replace(/avatarUrl: profile\.photos\?\.\[0\]\?\.value \|\| undefined,/, 'avatarUrl: (profile.photos?.[0]?.value as string) || undefined,');
fs.writeFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/integrations/google/google.service.ts', googleTs);

// 4. campaign.service.ts
let campaignTs = fs.readFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/services/campaign.service.ts', 'utf8');
campaignTs = campaignTs.replace(/import \{ v4 as uuidv4 \} from 'uuid';\n/, '');
campaignTs = campaignTs.replace(/uuidv4\(\)/g, 'crypto.randomUUID()');
campaignTs = campaignTs.replace(/const delay = Math\.max\(0, scheduledAtMs - Date\.now\(\)\);/g, 'const delay = Math.max(0, scheduledAtMs - Date.now());\n      const recordIdStr = record.id as string;');
campaignTs = campaignTs.replace(/emailRepository\.findById\(record\.id\)/g, 'emailRepository.findById(recordIdStr)');
fs.writeFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/services/campaign.service.ts', campaignTs);

// 5. email.worker.ts
let workerTs = fs.readFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/workers/email.worker.ts', 'utf8');
workerTs = workerTs.replace(/\(e\) => \{/g, '(e: any) => {');
fs.writeFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/workers/email.worker.ts', workerTs);

console.log('Fixed more TS errors');
