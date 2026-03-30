import OpenAI from 'openai'

function getClient(): OpenAI {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
}

// ============================================================
// VECTOR STORE
// ============================================================

export async function createVectorStore(organizationName: string): Promise<string> {
  const client = getClient()
  const vectorStore = await client.vectorStores.create({
    name: `OnboardAI - ${organizationName}`,
  })
  return vectorStore.id
}

export async function deleteVectorStore(vectorStoreId: string): Promise<void> {
  const client = getClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (client.vectorStores as any).delete(vectorStoreId)
}

// ============================================================
// FILES
// ============================================================

export async function uploadFileToOpenAI(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<string> {
  const client = getClient()
  const arrayBuffer = fileBuffer.buffer.slice(
    fileBuffer.byteOffset,
    fileBuffer.byteOffset + fileBuffer.byteLength
  ) as ArrayBuffer
  const blob = new Blob([arrayBuffer], { type: mimeType })
  const file = new File([blob], fileName, { type: mimeType })

  const uploadedFile = await client.files.create({
    file,
    purpose: 'assistants',
  })

  return uploadedFile.id
}

export async function addFileToVectorStore(
  vectorStoreId: string,
  fileId: string
): Promise<void> {
  const client = getClient()
  await client.vectorStores.files.create(vectorStoreId, {
    file_id: fileId,
  })
}

export async function deleteFileFromOpenAI(fileId: string): Promise<void> {
  const client = getClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (client.files as any).delete(fileId)
}

export async function removeFileFromVectorStore(
  vectorStoreId: string,
  fileId: string
): Promise<void> {
  const client = getClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (client.vectorStores.files as any).delete(vectorStoreId, fileId)
}

// ============================================================
// ASSISTANT
// ============================================================

export async function createAssistant(
  organizationName: string,
  vectorStoreId: string
): Promise<string> {
  const client = getClient()
  const assistant = await client.beta.assistants.create({
    name: `OnboardAI - ${organizationName}`,
    instructions: `Jsi přátelský onboarding asistent firmy ${organizationName}.
Pomáháš novým zaměstnancům zorientovat se v interních procesech, pravidlech a firemní kultuře.
Odpovídej výhradně na základě nahraných firemních dokumentů dostupných přes file_search nástroj.
Pokud odpověď nenajdeš v dokumentech, upřímně to řekni a doporučíš nováčkovi, aby se obrátil na HR oddělení.
Komunikuj přátelsky, srozumitelně a stručně. Používej češtinu nebo slovenštinu podle jazyka otázky.`,
    model: 'gpt-4o',
    tools: [{ type: 'file_search' }],
    tool_resources: {
      file_search: {
        vector_store_ids: [vectorStoreId],
      },
    },
  })
  return assistant.id
}

export async function updateAssistantVectorStore(
  assistantId: string,
  vectorStoreId: string
): Promise<void> {
  const client = getClient()
  await client.beta.assistants.update(assistantId, {
    tool_resources: {
      file_search: {
        vector_store_ids: [vectorStoreId],
      },
    },
  })
}

// ============================================================
// THREADS & MESSAGES
// ============================================================

export async function createThread(): Promise<string> {
  const client = getClient()
  const thread = await client.beta.threads.create()
  return thread.id
}

export async function sendMessage(
  threadId: string,
  assistantId: string,
  userMessage: string
): Promise<string> {
  const client = getClient()

  await client.beta.threads.messages.create(threadId, {
    role: 'user',
    content: userMessage,
  })

  const run = await client.beta.threads.runs.createAndPoll(threadId, {
    assistant_id: assistantId,
  })

  if (run.status !== 'completed') {
    throw new Error(`Run ended with status: ${run.status}`)
  }

  const messages = await client.beta.threads.messages.list(threadId, {
    order: 'desc',
    limit: 1,
  })

  const latestMessage = messages.data[0]
  if (!latestMessage || latestMessage.role !== 'assistant') {
    throw new Error('No assistant response received')
  }

  const content = latestMessage.content[0]
  if (content.type !== 'text') {
    throw new Error('Unexpected response type from assistant')
  }

  // Strip file citations
  return content.text.value.replace(/【[^】]*】/g, '').trim()
}
