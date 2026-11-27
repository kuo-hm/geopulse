import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function configureApp(app: INestApplication) {
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.setGlobalPrefix('api', { exclude: ['health', 'ready'] });
  app.enableCors({ origin: true, credentials: true });
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('GeoPulse GPS API')
    .setDescription('Baanool GPS-311 (Coban GPS103) tracking, geofencing, fuel & traject reporting API')
    .setVersion('1.0')
    .addBearerAuth()
    .addSecurityRequirements('bearer')
    .build();

  const documentFactory = () => {
    const doc = SwaggerModule.createDocument(app, swaggerConfig);
    doc.paths['/docs-json'] = {
      get: { summary: 'OpenAPI JSON document', responses: { '200': { description: 'OpenAPI specification' } } },
    };
    return doc;
  };
  SwaggerModule.setup('docs', app, documentFactory);
}
