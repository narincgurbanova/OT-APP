export default function Stub({ title }: { title: string }) {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-gray-600 mt-2">Module enabled. UI will be filled as APIs connect.</p>
    </div>
  );
}