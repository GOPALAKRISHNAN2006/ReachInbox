const fs = require('fs');

let esTs = fs.readFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/integrations/elasticsearch/elasticsearch.service.ts', 'utf8');
esTs = esTs.replace(/\.valueOf\(\)/g, '');
fs.writeFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/integrations/elasticsearch/elasticsearch.service.ts', esTs);

let googleTs = fs.readFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/integrations/google/google.service.ts', 'utf8');
googleTs = googleTs.replace(/avatarUrl:.+/g, 'avatarUrl: profile.photos && profile.photos[0] && profile.photos[0].value ? profile.photos[0].value : undefined,');
fs.writeFileSync('c:/Users/ELCOT/OneDrive/Desktop/STUDY FOLDER/outbox/backend/src/integrations/google/google.service.ts', googleTs);
