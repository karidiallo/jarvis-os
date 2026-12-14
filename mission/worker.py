"""Only boolean checkpoints cross this private socket. No gateway or profile."""
import asyncio
import json
import os
from tools.todo_tool import TodoStore, todo_tool

PATH = '/run/mission/tasks.sock'
STEPS = ['SCOUT · Check source', 'LEO · Qualify opportunity',
         'JACKIE · Prepare copy', 'MARLON · Review copy']


def compile_tasks(flags):
    if not isinstance(flags, list) or len(flags) != len(STEPS) or any(type(v) is not bool for v in flags):
        raise ValueError()
    items = [dict(id=str(i+1), content=name, status='completed' if flags[i] else 'pending')
             for i, name in enumerate(STEPS)]
    return todo_tool(items, store=TodoStore())


async def serve(reader, writer):
    try:
        flags = json.loads(await asyncio.wait_for(reader.readline(), 1))
        writer.write(compile_tasks(flags).encode() + b'\n')
        await asyncio.wait_for(writer.drain(), 1)
    except (ValueError, TimeoutError, ConnectionError):
        pass
    finally:
        writer.close()


async def main():
    os.umask(0o077)
    if os.path.exists(PATH):
        os.unlink(PATH)
    async with await asyncio.start_unix_server(serve, PATH, limit=96, backlog=4) as server:
        await server.serve_forever()


if __name__ == '__main__':
    asyncio.run(main())
