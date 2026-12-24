import type { QueryConfig ,QueryConfigValues} from 'pg';

class RawSql {
  public readonly value: string;
  constructor(value: string) {
    this.value = value;
  }
}

export function raw(value: string): RawSql {
  return new RawSql(value);
}

export function sql<T extends unknown[] = unknown[]>(
  strings: TemplateStringsArray,
  ...values: unknown[]
): QueryConfig<T> {
  let text = '';
  const queryValues: unknown[] = [];

  strings.forEach((string, i) => {
    text += string;

    if (i < values.length) {
      const value = values[i];

      if (value instanceof RawSql) {
        text += value.value;
      } else {
        queryValues.push(value);
        text += `$${queryValues.length}`;
      }
    }
  });

  return {
    text,
    values: queryValues as QueryConfigValues<T>,
  };
}

sql.raw = raw;
