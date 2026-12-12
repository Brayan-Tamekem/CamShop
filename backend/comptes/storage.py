from django.core.files.storage import Storage, storages
from django.utils.deconstruct import deconstructible


@deconstructible
class IdentityDocumentStorage(Storage):
    """Use the configured private local or R2 storage for identity documents."""

    def __init__(self):
        self.storage = storages["identity_documents"]

    def __getattr__(self, name):
        return getattr(self.storage, name)

    def _open(self, name, mode="rb"):
        return self.storage.open(name, mode)

    def _save(self, name, content):
        return self.storage.save(name, content)

    def exists(self, name):
        return self.storage.exists(name)

    def delete(self, name):
        return self.storage.delete(name)

    def url(self, name):
        return self.storage.url(name)

    def path(self, name):
        return self.storage.path(name)
