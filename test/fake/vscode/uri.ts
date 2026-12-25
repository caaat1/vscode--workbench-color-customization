import path from 'node:path'

export class Uri {
  public readonly path: string

  public readonly scheme = 'file'

  private constructor(filePath: string) {
    this.path = filePath
  }

  public get fsPath(): string {
    return this.path
  }

  public static file(filePath: string): Uri {
    return new Uri(filePath)
  }

  public static joinPath(
    base: Readonly<Uri>,
    ...segmentList: readonly string[]
  ): Uri {
    return new Uri(path.posix.join(base.path, ...segmentList))
  }

  public toString(): string {
    return `${this.scheme}://${this.path}`
  }
}
