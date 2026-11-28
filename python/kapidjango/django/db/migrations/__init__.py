from .migration import Migration  # noqa
from .operations import (CreateModel, DeleteModel, AddField, RemoveField, AlterField, RenameField, RenameModel,  # noqa
                         AlterModelOptions, AlterUniqueTogether, RunPython, RunSQL, AddIndex, AddConstraint, AlterModelTable)
swappable_dependency = lambda value: (value.split('.')[0], '__first__')  # noqa: E731
