const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = dir + '/' + file;
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) { 
      results = results.concat(walk(file));
    } else {
      if (file.endsWith('.ts')) results.push(file);
    }
  });
  return results;
}

const files = walk('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src');

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;

  // Replace logger.error('Message', err) with logger.error({err}, 'Message')
  // Regex looks for logger.error(`...` or '...' or "...", err);
  const regex = /logger\.error\(\s*(`[^`]*`|'[^']*'|"[^"]*")\s*,\s*([a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)?)\s*\)/g;
  if (regex.test(content)) {
    content = content.replace(regex, "logger.error({ err: $2 }, $1)");
    changed = true;
  }

  // Also replace worker global error specifically
  const regex2 = /logger\.error\(\s*'Worker global error:',\s*err\s*\)/g;
  if (regex2.test(content)) {
    content = content.replace(regex2, "logger.error({ err }, 'Worker global error:')");
    changed = true;
  }

  // Fix campaign.service.ts
  if (file.includes('campaign.service.ts')) {
    content = content.replace(/record\.scheduledAt\.getTime\(\)/g, "new Date(record.scheduledAt).getTime()");
    content = content.replace(/import \{ EmailStatus, CampaignStatus, Prisma \} from '@prisma\/client';/, "import { EmailStatus, CampaignStatus, Prisma } from '@prisma/client';\nimport { v4 as uuidv4 } from 'uuid';");
    content = content.replace(/crypto\.randomUUID\(\)/g, "uuidv4()");
    changed = true;
  }

  // Fix google.service.ts
  if (file.includes('google.service.ts')) {
    content = content.replace(/avatarUrl: profile\.photos\?\.\[0\]\?\.value,/g, "avatarUrl: profile.photos?.[0]?.value || undefined,");
    changed = true;
  }

  // Fix email.worker.ts
  if (file.includes('email.worker.ts')) {
    content = content.replace(/if \(campaign\.emails\) \{/g, "if ((campaign as any).emails) {");
    content = content.replace(/campaign\.emails\.every/g, "(campaign as any).emails.every");
    // Also, err in catch (err: any) is fine.
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Fixed', file);
  }
});
