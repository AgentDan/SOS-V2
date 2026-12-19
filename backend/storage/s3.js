import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export function createS3Storage(env) {
  const bucket = env.S3_BUCKET;
  const client = new S3Client({
    region: env.S3_REGION || 'auto',
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });

  return {
    async put(key, buffer, contentType) {
      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }));
    },

    async remove(key) {
      await client.send(new DeleteObjectCommand({
        Bucket: bucket,
        Key: key,
      }));
    },

    async get(key) {
      const result = await client.send(new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      }));
      return Buffer.from(await result.Body.transformToByteArray());
    },

    async signedGetUrl(key, seconds) {
      const command = new GetObjectCommand({ Bucket: bucket, Key: key });
      return getSignedUrl(client, command, { expiresIn: seconds });
    },

    isConfigured() {
      return true;
    },
  };
}
