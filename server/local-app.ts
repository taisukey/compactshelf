// The local Node app instance: buildApp over the sample data.
// Kept out of server/app.ts so the Workers bundle never evaluates a
// module-level instance it does not use.
import { buildApp } from './app.ts'
import { parts } from './data.ts'

export default buildApp(parts)
