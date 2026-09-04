import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Download, Trash2, FileText, Plus, Lock } from "lucide-react";

export function FileManager() {
  const [isOpen, setIsOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [fileDescription, setFileDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Queries
  const { data: files, isLoading, refetch } = trpc.files.listFiles.useQuery();

  // Mutations
  const uploadFileMutation = trpc.files.uploadFile.useMutation({
    onSuccess: () => {
      toast.success("File uploaded successfully");
      setFileName("");
      setFileDescription("");
      setSelectedFile(null);
      setIsOpen(false);
      refetch();
    },
    onError: (error) => {
      toast.error(`Upload failed: ${error.message}`);
    },
  });

  const deleteFileMutation = trpc.files.deleteFile.useMutation({
    onSuccess: () => {
      toast.success("File removed from active files");
      refetch();
    },
    onError: (error) => {
      toast.error(`Delete failed: ${error.message}`);
    },
  });

  const downloadFileMutation = trpc.files.downloadFile.useMutation({
    onSuccess: (data) => {
      // Create a link and trigger download
      const link = document.createElement("a");
      link.href = data.url;
      link.download = data.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("Download started");
    },
    onError: (error) => {
      toast.error(`Download failed: ${error.message}`);
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setFileName(file.name);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error("Please select a file");
      return;
    }

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64 = (e.target?.result as string).split(",")[1];
        await uploadFileMutation.mutateAsync({
          fileName: fileName || selectedFile.name,
          fileType: selectedFile.type,
          fileContent: base64,
          description: fileDescription,
        });
      };
      reader.readAsDataURL(selectedFile);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-background text-foreground">
      {/* Header */}
      <div className="border-b border-border p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-accent" />
          <h2 className="text-lg font-semibold">File Manager</h2>
        </div>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-2">
              <Plus className="w-4 h-4" />
              Upload
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Upload File</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">File</label>
                <Input
                  type="file"
                  onChange={handleFileSelect}
                  disabled={isUploading}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">File Name</label>
                <Input
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="e.g., My Document.pdf"
                  disabled={isUploading}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Description</label>
                <Textarea
                  value={fileDescription}
                  onChange={(e) => setFileDescription(e.target.value)}
                  placeholder="Optional description..."
                  disabled={isUploading}
                  rows={3}
                />
              </div>
              <Button
                onClick={handleUpload}
                disabled={isUploading || !selectedFile}
                className="w-full"
              >
                {isUploading ? "Uploading..." : "Upload"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* File List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {isLoading ? (
          <div className="text-center text-muted-foreground py-8">Loading files...</div>
        ) : files && files.length > 0 ? (
          files.map((file) => (
            <Card key={file.id} className="p-3 flex items-center justify-between hover:bg-accent/5 transition">
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate text-sm">{file.fileName}</p>
                {file.description && (
                  <p className="text-xs text-muted-foreground truncate">{file.description}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {(file.fileSizeBytes / 1024).toFixed(2)} KB • {new Date(file.createdAt).toLocaleDateString()}
                </p>
                {file.objectAvailability === "authorization_required" && (
                  <p className="mt-1 flex items-center gap-1 text-[10px] text-amber-500/70">
                    <Lock className="h-3 w-3" /> Historical metadata recovered; original object authorization required
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 ml-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => downloadFileMutation.mutate({ fileId: file.id })}
                  disabled={downloadFileMutation.isPending || file.objectAvailability !== "managed"}
                  title={file.objectAvailability === "managed" ? "Download file" : "Original object authorization required"}
                >
                  <Download className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => deleteFileMutation.mutate({ fileId: file.id })}
                  disabled={deleteFileMutation.isPending}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            </Card>
          ))
        ) : (
          <div className="text-center text-muted-foreground py-8">No files yet. Upload one to get started.</div>
        )}
      </div>
    </div>
  );
}
