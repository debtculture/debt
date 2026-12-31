/** Text with every @handle turned into a link to that X profile. */
export function WithHandles({ text }: { text: string }) {
  return (
    <>
      {text.split(/(@\w{1,15})/g).map((part, i) =>
        /^@\w{1,15}$/.test(part) ? (
          <a key={i} href={`https://x.com/${part.slice(1)}`} target="_blank" rel="noreferrer" className="font-semibold">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}
